"""End-to-end API flow on a throwaway database with the offline provider."""
from __future__ import annotations

import os
import tempfile

os.environ["MARKA_DATA_DIR"] = tempfile.mkdtemp(prefix="marka-test-")
os.environ["MARKA_PROVIDER"] = "baseline"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from marka import main, seed  # noqa: E402
from marka.pipeline import run  # noqa: E402


@pytest.fixture(scope="module")
def client():
    # Run background work inline so the test can observe results.
    def inline(ids, regrade_only=False):
        for i in ids:
            run.process_script(i, regrade_only=regrade_only)

    main.process_in_background = inline
    seed.build(verbose=False)
    with TestClient(main.app) as c:
        tok = c.post("/api/auth/login", json={"email": seed.TEACHER["email"], "password": seed.TEACHER["password"]})
        assert tok.status_code == 200
        c.headers["Authorization"] = "Bearer " + tok.json()["token"]
        yield c


def test_auth_required():
    with TestClient(main.app) as c:
        assert c.get("/api/assessments").status_code == 401
        assert c.post("/api/auth/login", json={"email": "x", "password": "y"}).status_code == 401


def test_sample_processed(client):
    a = client.get("/api/assessments").json()[0]
    assert a["progress"]["scripts"] == 6 and a["progress"]["processing"] == 0
    scripts = client.get(f"/api/assessments/{a['id']}/scripts").json()
    faint = next(s for s in scripts if s["candidate_no"] == "028")
    assert not faint["readable"] and faint["quality_issues"]
    detail = client.get(f"/api/scripts/{scripts[0]['id']}").json()
    ev = detail["questions"][0]["answer"]["evaluation"]
    assert ev["provider"] == "baseline" and ev["needs_review"] and ev["sources"]
    img = client.get(detail["page_list"][0]["processed"])
    assert img.status_code == 200 and img.headers["content-type"].startswith("image/")


def test_review_release_and_student_access(client):
    a = client.get("/api/assessments").json()[0]
    aid = a["id"]
    assert client.post(f"/api/assessments/{aid}/release").status_code == 409
    for s in client.get(f"/api/assessments/{aid}/scripts").json():
        d = client.get(f"/api/scripts/{s['id']}").json()
        for q in d["questions"]:
            ans = q["answer"]
            body = {"scores": ans["mark"]["scores"], "feedback": "ok", "approve": True}
            r = client.put(f"/api/answers/{ans['id']}/mark", json=body)
            if not s["readable"]:
                assert r.status_code == 409  # readability must be confirmed first
                assert client.patch(f"/api/scripts/{s['id']}", json={"readable_confirmed": True}).status_code == 200
                r = client.put(f"/api/answers/{ans['id']}/mark", json=body)
            assert r.status_code == 200
            s["readable"] = True
    res = client.post(f"/api/assessments/{aid}/release").json()
    assert res["assessment"]["status"] == "released" and res["complete"] == 6
    assert res["agreement"]["answers"] == 12
    codes = client.get(f"/api/assessments/{aid}/access-codes").json()
    student = client.post("/api/student/result", json={"candidate_no": codes[0]["candidate_no"],
                                                         "access_code": codes[0]["access_code"]})
    assert student.status_code == 200 and student.json()["grade"]
    assert client.post("/api/student/result", json={"candidate_no": codes[0]["candidate_no"],
                                                     "access_code": "WRONG"}).status_code == 404
    assert client.get(f"/api/assessments/{aid}/report.pdf").content[:4] == b"%PDF"
    assert "candidate_no" in client.get(f"/api/assessments/{aid}/export.csv").text

    # Changing a criterion reopens approvals and withdraws the release.
    full = client.get(f"/api/assessments/{aid}").json()
    qs = full["questions"]
    qs[0]["criteria"][0]["max"] = 4
    r = client.put(f"/api/assessments/{aid}/rubric", json={"questions": qs}).json()
    assert r["changed"] == 1 and r["reopened"] == 6 and r["release_withdrawn"]
    after = client.get(f"/api/assessments/{aid}").json()
    assert after["status"] == "grading" and after["max"] == 21


def test_upload_new_script(client):
    aid = client.get("/api/assessments").json()[0]["id"]
    src = next((seed.settings.uploads).rglob("scan-041-p1.jpg"))
    with open(src, "rb") as f:
        r = client.post(f"/api/assessments/{aid}/scripts", data={"mode": "one", "candidate_no": "099"},
                        files=[("files", ("scan.jpg", f, "image/jpeg"))])
    assert r.status_code == 200
    sid = r.json()[0]["id"]
    d = client.get(f"/api/scripts/{sid}").json()
    assert d["status"] == "graded" and d["questions"][0]["answer"]["evaluation"]
    bad = client.post(f"/api/assessments/{aid}/scripts", files=[("files", ("x.txt", b"hi", "text/plain"))])
    assert bad.status_code == 415
