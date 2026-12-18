import { Card, Typography } from "antd";
import { ArrowUpOutlined, ArrowDownOutlined } from "@ant-design/icons";

const { Text } = Typography;

export default function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  accentColor = "#2563eb",
}) {
  return (
    <Card
      hoverable
      style={{
        height: "100%",
        borderRadius: 14,
        border: "1px solid #e2e8f0",
        boxShadow: "0 2px 12px rgba(15, 23, 42, 0.04)",
      }}
      bodyStyle={{ padding: "18px 20px" }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.03em" }}>
            {title}
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, color: "#0f172a", marginTop: 4, lineHeight: 1.2 }}>
            {value}
          </div>
          {subtitle && (
            <Text style={{ display: "block", marginTop: 6, fontSize: 12, color: "#64748b" }}>
              {subtitle}
            </Text>
          )}
          {trend && (
            <Text
              style={{
                display: "inline-block",
                marginTop: 6,
                color: trend.isPositive ? "#059669" : "#dc2626",
                fontWeight: 600,
                fontSize: 12,
              }}
            >
              {trend.isPositive ? <ArrowUpOutlined /> : <ArrowDownOutlined />} {trend.value}
            </Text>
          )}
        </div>

        {Icon && (
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: `${accentColor}15`,
              color: accentColor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
              flexShrink: 0,
            }}
          >
            <Icon />
          </div>
        )}
      </div>
    </Card>
  );
}
