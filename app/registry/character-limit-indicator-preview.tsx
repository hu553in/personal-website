'use client';

import { useState } from 'react';

import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { CharacterLimitIndicator } from '@/registry/default/ui/character-limit-indicator';

const previewMaxLength = 48;
const initialPreviewText = 'senior software engineer';

const CharacterLimitIndicatorPreview = () => {
  const [value, setValue] = useState(initialPreviewText);

  return (
    <Field label='sample text'>
      <div className='relative z-10'>
        <Input
          className='pr-[36px]'
          maxLength={previewMaxLength}
          onValueChange={setValue}
          placeholder='type something to reveal the indicator'
          value={value}
        />
        <CharacterLimitIndicator
          className='absolute top-1/2 right-[4px] -translate-y-1/2'
          currentLength={value.length}
          maxLength={previewMaxLength}
        />
      </div>
    </Field>
  );
};

export { CharacterLimitIndicatorPreview };
