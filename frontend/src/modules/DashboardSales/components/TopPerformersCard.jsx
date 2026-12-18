import { Card, List, Avatar, Typography, Space, Tag, Empty } from "antd";
import { TrophyOutlined, RiseOutlined, UserOutlined } from "@ant-design/icons";

const { Text } = Typography;

export default function TopPerformersCard({ performers = [], title }) {
  return (
    <Card
      style={{
        height: "100%",
        borderRadius: 16,
        border: "1px solid #e2e8f0",
        boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
      }}
      bodyStyle={{ padding: "20px 24px" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <TrophyOutlined style={{ color: "#f59e0b", fontSize: 18 }} />
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>{title}</h3>
      </div>

      {!performers || performers.length === 0 ? (
        <Empty description="Belum ada data performer" />
      ) : (
        <List
          itemLayout="horizontal"
          dataSource={performers}
          renderItem={(item, index) => (
            <List.Item style={{ padding: "10px 0" }}>
              <List.Item.Meta
                avatar={
                  <Avatar
                    style={{
                      backgroundColor:
                        index === 0
                          ? "#f59e0b"
                          : index === 1
                            ? "#64748b"
                            : index === 2
                              ? "#b45309"
                              : "#2563eb",
                    }}
                    icon={<UserOutlined />}
                  />
                }
                title={
                  <Space size={6}>
                    <Text strong style={{ color: "#0f172a" }}>{item.name}</Text>
                    {index < 3 && (
                      <Tag color={index === 0 ? "gold" : index === 1 ? "default" : "orange"} style={{ borderRadius: 6, margin: 0 }}>
                        #{index + 1}
                      </Tag>
                    )}
                  </Space>
                }
                description={
                  <Space size={6} style={{ fontSize: 12 }}>
                    <Text type="secondary">{item.visits} kunjungan</Text>
                    <Text type="secondary">&bull;</Text>
                    <Text style={{ color: "#059669", fontWeight: 600 }}>
                      {item.conversions}% foto lengkap
                    </Text>
                  </Space>
                }
              />

              <Tag color="blue" style={{ borderRadius: 8, padding: "4px 10px", fontWeight: 700, margin: 0 }}>
                <RiseOutlined style={{ marginRight: 4 }} />
                {item.revenue}
              </Tag>
            </List.Item>
          )}
        />
      )}
    </Card>
  );
}
