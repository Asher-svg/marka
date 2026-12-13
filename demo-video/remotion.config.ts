import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
// macOS blocks headless Chrome from reading its own files inside ~/Downloads.
// `npm run render` copies Chrome to ~/Library/Caches and points here.
if (process.env.MARKA_CHROME) Config.setBrowserExecutable(process.env.MARKA_CHROME);
