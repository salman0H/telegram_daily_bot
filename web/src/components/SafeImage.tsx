import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SafeImageProps {
  url?: string;
  fallbackUrl?: string;
  alt: string;
  source?: string;
  className?: string;
  placeholderLabel?: string;
}

export function SafeImage({
  url,
  fallbackUrl,
  alt,
  source,
  className = 'safe-img',
  placeholderLabel,
}: SafeImageProps) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'broken'>(url ? 'primary' : 'broken');

  const activeSrc = stage === 'primary' ? url : stage === 'fallback' ? fallbackUrl : '';

  if (stage === 'broken' || !activeSrc) {
    return (
      <div className="img-placeholder" role="img" aria-label={alt}>
        <ImageOff size={20} strokeWidth={1.6} />
        <span>{placeholderLabel || source || 'تصویر در دسترس نیست'}</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => {
        if (stage === 'primary' && fallbackUrl && fallbackUrl !== url) {
          setStage('fallback');
        } else {
          setStage('broken');
        }
      }}
    />
  );
}
