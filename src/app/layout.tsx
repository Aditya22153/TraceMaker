// Preview shell: serves the TraceMark frontend (./frontend) from the root Next.js app so the
// platform preview works. In your own checkout you simply run `npm run dev` inside /frontend.
import FrontendLayout, { metadata as frontendMetadata } from "../../frontend/src/app/layout";

export const metadata = frontendMetadata;
export default FrontendLayout;
