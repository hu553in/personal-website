import { CodeBlock } from '@/components/code-block';

import type { BloodRainPresetKey } from './blood-rain-documentation';
import { bloodRainDocumentation, formatBloodRainUsage } from './blood-rain-documentation';
import { BloodRainPreview } from './blood-rain-preview';
import { RegistryDemoSection } from './documentation-primitives';

const BloodRainDemo = () => {
  const usageBlocks: Readonly<Record<BloodRainPresetKey, React.ReactNode>> = {
    contained: <CodeBlock code={formatBloodRainUsage('contained')} language='tsx' lineNumbers />,
    viewport: <CodeBlock code={formatBloodRainUsage('viewport')} language='tsx' lineNumbers />,
  };

  return (
    <RegistryDemoSection
      description={bloodRainDocumentation.description}
      details={bloodRainDocumentation.details}
      id={bloodRainDocumentation.id}
      title={bloodRainDocumentation.title}
    >
      <BloodRainPreview
        installBlock={<CodeBlock code={bloodRainDocumentation.installCommand} language='bash' />}
        usageBlocks={usageBlocks}
      />
    </RegistryDemoSection>
  );
};

export { BloodRainDemo };
