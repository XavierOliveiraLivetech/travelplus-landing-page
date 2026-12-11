import { SiteContent } from "./SiteContent";

export default function Home() {
  return (
    // No page slide (test): the View Transition snapshot covers the whole (very
    // tall) page, suspected of making navigation take seconds on iPhone Safari.
    <SiteContent />
  );
}
