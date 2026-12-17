import { skills } from "@/app/profile-data";
import { SkillsCloud } from "@/app/skills-cloud";

import {
  RegistryComponentCodeTabs,
  RegistryDemoSection,
} from "./documentation-primitives";
import { tagCloudDocumentation } from "./tag-cloud-documentation";

const TagCloudDemo = () => (
  <RegistryDemoSection
    description={tagCloudDocumentation.description}
    details={tagCloudDocumentation.details}
    id={tagCloudDocumentation.id}
    title={tagCloudDocumentation.title}
  >
    <SkillsCloud groups={skills} />
    <RegistryComponentCodeTabs documentation={tagCloudDocumentation} />
  </RegistryDemoSection>
);

export { TagCloudDemo };
