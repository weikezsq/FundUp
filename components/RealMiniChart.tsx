import React, { useEffect, useRef } from 'react';

export interface MicroTrendData {
  tickerId: number;
  type: number;
  timestamp: number;
  preClose: string;
  current: number;
  count: number;
  data: string[];  // ["index,price", ...]
}

interface RealMiniChartProps {
  data: MicroTrendData;
  isUp: boolean;
}

export const RealMiniChart: React.FC<RealMiniChartProps> = ({ data, isUp }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !data.data || data.data.length === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // 清空画布
    ctx.clearRect(0, 0, width, height);

    // 解析数据: "39,3.06" -> {x: 39, y: 3.06}
    const points = data.data.map(item => {
      const [index, price] = item.split(',');
      return { x: parseFloat(index), y: parseFloat(price) };
    });

    if (points.length < 2) return;

    // 计算Y轴范围
    const minY = Math.min(...points.map(p => p.y));
    const maxY = Math.max(...points.map(p => p.y));
    const rangeY = maxY - minY || 1;

    // 绘制折线
    ctx.beginPath();
    ctx.strokeStyle = isUp ? '#00c853' : '#ff1744';
    ctx.lineWidth = 1.5;

    points.forEach((point, i) => {
      const x = (point.x / data.count) * width;
      const y = height - ((point.y - minY) / rangeY) * height;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.stroke();
  }, [data, isUp]);

  return <canvas ref={canvasRef} width={80} height={32} className="w-full h-full" />;
};

