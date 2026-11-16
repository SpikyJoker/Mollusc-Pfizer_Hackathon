/// <reference types="vite/client" />

// Extend Chart.js types to include the trendlineLinear property from chartjs-plugin-trendline
declare module 'chart.js' {
  interface ChartTypeRegistry {
    scatter: {
      dataset: ScatterDatasetType;
    }
  }

  interface ScatterDatasetType {
    trendlineLinear?: {
      style?: string;
      lineStyle?: string;
      width?: number;
      projection?: boolean;
      trendlineType?: 'linear' | 'polynomial' | 'exponential' | 'power';
      order?: number;
      colorMin?: string;
      colorMax?: string;
      lineWidth?: number;
    } | false;
  }
}
