import React from 'react';

const DesignSidePreview = ({ baseImage, sideDesign, label, size = 160 }) => {
  if (!baseImage && !sideDesign?.image) {
    return null;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
      <div
        style={{
          position: 'relative',
          width: `${size}px`,
          height: `${size}px`,
          overflow: 'hidden',
          borderRadius: '6px',
          backgroundColor: '#111'
        }}
      >
        {baseImage && (
          <img
            src={baseImage}
            alt={label || 'Product'}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        )}
        {sideDesign?.image && (
          <img
            src={sideDesign.image}
            alt={`${label || 'Design'} overlay`}
            style={{
              position: 'absolute',
              left: `${sideDesign.position?.x ?? 50}%`,
              top: `${sideDesign.position?.y ?? 50}%`,
              transform: `translate(-50%, -50%) rotate(${sideDesign.rotation || 0}deg)`,
              width: `${sideDesign.scale || 100}%`,
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
              opacity: (sideDesign.opacity ?? 100) / 100,
              pointerEvents: 'none'
            }}
          />
        )}
        {sideDesign?.texts?.map((text, index) => (
          <div
            key={text.id || index}
            style={{
              position: 'absolute',
              left: `${text.position?.x ?? 50}%`,
              top: `${text.position?.y ?? 50}%`,
              transform: `translate(-50%, -50%) rotate(${text.rotation || 0}deg)`,
              color: text.color || '#ffffff',
              fontSize: `${Math.max(10, Math.round((text.size || 16) * (size / 200)))}px`,
              fontFamily: text.font || 'Arial',
              fontWeight: text.style?.bold ? 'bold' : 'normal',
              fontStyle: text.style?.italic ? 'italic' : 'normal',
              textDecoration: text.style?.underline ? 'underline' : 'none',
              textShadow: text.style?.shadow ? '2px 2px 4px rgba(0,0,0,0.4)' : 'none',
              WebkitTextStroke: text.style?.outline ? '1px black' : 'none',
              whiteSpace: 'nowrap',
              pointerEvents: 'none'
            }}
          >
            {text.text}
          </div>
        ))}
      </div>
      {label && (
        <span style={{ fontSize: '12px', color: '#9ca3af' }}>{label}</span>
      )}
    </div>
  );
};

const DesignPreviewCanvas = ({
  product,
  customDesign,
  size = 160,
  showBackIfPresent = true
}) => {
  const hasBackCustomization = Boolean(
    customDesign?.back?.image || customDesign?.back?.texts?.length > 0
  );

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-start' }}>
      <DesignSidePreview
        baseImage={product?.image}
        sideDesign={customDesign?.front}
        label={hasBackCustomization && showBackIfPresent ? 'Front' : undefined}
        size={size}
      />
      {showBackIfPresent && hasBackCustomization && (
        <DesignSidePreview
          baseImage={product?.backImage || product?.image}
          sideDesign={customDesign?.back}
          label="Back"
          size={size}
        />
      )}
    </div>
  );
};

export default DesignPreviewCanvas;
