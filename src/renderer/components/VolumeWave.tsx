import React from 'react';

interface VolumeWaveProps {
  volume: number; // 0-100
  barCount?: number;
  color?: string;
}

const VolumeWave: React.FC<VolumeWaveProps> = ({ volume, barCount = 5, color = 'var(--accent-red)' }) => {
  // 根据音量计算每个柱子的高度
  const getBarHeight = (index: number) => {
    // 创建波动效果，不同柱子有不同的高度变化
    const baseHeight = (volume / 100) * 100;
    const variation = Math.sin(Date.now() / 200 + index * 0.5) * 20;
    const height = Math.max(10, Math.min(100, baseHeight + variation));
    return `${height}%`;
  };

  return (
    <div className="volume-wave">
      {Array.from({ length: barCount }).map((_, index) => (
        <div
          key={index}
          className="volume-bar"
          style={{
            height: getBarHeight(index),
            backgroundColor: color,
            animationDelay: `${index * 0.1}s`
          }}
        />
      ))}
      <style>{`
        .volume-wave {
          display: flex;
          align-items: flex-end;
          gap: 4px;
          height: 32px;
        }

        .volume-bar {
          width: 4px;
          border-radius: 2px;
          animation: wave 0.8s ease-in-out infinite;
          transition: height 0.1s ease;
        }

        .volume-bar:nth-child(1) {
          animation-duration: 0.8s;
        }

        .volume-bar:nth-child(2) {
          animation-duration: 0.7s;
        }

        .volume-bar:nth-child(3) {
          animation-duration: 0.9s;
        }

        .volume-bar:nth-child(4) {
          animation-duration: 0.75s;
        }

        .volume-bar:nth-child(5) {
          animation-duration: 0.85s;
        }
      `}</style>
    </div>
  );
};

export default VolumeWave;
