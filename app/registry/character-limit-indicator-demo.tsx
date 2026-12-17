import { characterLimitIndicatorDocumentation } from "./character-limit-indicator-documentation";
import { CharacterLimitIndicatorPreview } from "./character-limit-indicator-preview";
import {
  RegistryComponentCodeTabs,
  RegistryDemoSection,
} from "./documentation-primitives";

const CharacterLimitIndicatorDemo = () => (
  <RegistryDemoSection
    description={characterLimitIndicatorDocumentation.description}
    details={characterLimitIndicatorDocumentation.details}
    id={characterLimitIndicatorDocumentation.id}
    title={characterLimitIndicatorDocumentation.title}
  >
    <CharacterLimitIndicatorPreview />
    <RegistryComponentCodeTabs
      documentation={characterLimitIndicatorDocumentation}
    />
  </RegistryDemoSection>
);

export { CharacterLimitIndicatorDemo };
