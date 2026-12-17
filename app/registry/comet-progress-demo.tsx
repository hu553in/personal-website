import { cometProgressDocumentation } from "./comet-progress-documentation";
import { CometProgressPreview } from "./comet-progress-preview";
import {
  RegistryComponentCodeTabs,
  RegistryDemoSection,
} from "./documentation-primitives";

const CometProgressDemo = () => (
  <RegistryDemoSection
    description={cometProgressDocumentation.description}
    details={cometProgressDocumentation.details}
    id={cometProgressDocumentation.id}
    title={cometProgressDocumentation.title}
  >
    <CometProgressPreview />
    <RegistryComponentCodeTabs documentation={cometProgressDocumentation} />
  </RegistryDemoSection>
);

export { CometProgressDemo };
