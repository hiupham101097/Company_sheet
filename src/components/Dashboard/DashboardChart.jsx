import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';

export default function DashboardChart({ data, formatVND }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart className="overview-chart-change" data={data}>
        <defs>
          <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#4E9F8E" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#4E9F8E" stopOpacity={0.0} />
          </linearGradient>
          <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#FB7185" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#FB7185" stopOpacity={0.0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
        <XAxis dataKey="month" stroke="#64748B" fontSize={11} minTickGap={12} tickLine={false} />
        <YAxis
          stroke="#64748B"
          width={48}
          fontSize={11}
          tickLine={false}
          tickFormatter={(val) => `${(val / 1000000).toFixed(0)}Tr`}
        />
        <Tooltip
          formatter={(value) => [formatVND(value), '']}
          labelStyle={{ fontWeight: 'bold', color: '#1E293B', fontSize: '12px' }}
          contentStyle={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #CEE8DD',
            boxShadow: '0 8px 24px rgba(78, 159, 142, 0.12)',
            fontSize: '12px'
          }}
        />
        <Area
          type="monotone"
          dataKey="revenue"
          name="Doanh thu"
          stroke="#4E9F8E"
          strokeWidth={2.5}
          isAnimationActive={false}
          fillOpacity={1}
          fill="url(#colorRev)"
        />
        <Area
          type="monotone"
          dataKey="expense"
          name="Chi phí"
          stroke="#FB7185"
          strokeWidth={2}
          isAnimationActive={false}
          fillOpacity={1}
          fill="url(#colorExp)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
