import { Table } from "antd";
import { useSelector } from "react-redux";
import { useMemo } from "react";

export default function RecentTable({ dataTableColumns = [], types }) {
  const productivity = useSelector((state) => state.erp.productivity);
  const result = productivity?.result ?? [];
  const isLoading = productivity?.isLoading;
  const isSuccess = productivity?.isSuccess;

  const sortedData = useMemo(() => {
    if (!isSuccess || !Array.isArray(result)) return [];

    const delmarOnly = result.filter(
      (item) => String(item.status_kendaraan || "") === "Delmar Group"
    );

    switch (types) {
      case "topFrekuensi":
        return [...delmarOnly].sort((a, b) => Number(b.frekuensi) - Number(a.frekuensi)).slice(0, 5);
      case "lowFrekuensi":
        return [...delmarOnly].sort((a, b) => Number(a.frekuensi) - Number(b.frekuensi)).slice(0, 5);
      case "topVolume":
        return [...delmarOnly]
          .sort(
            (a, b) =>
              (Number(b.volume_panen) + Number(b.volume_bongkar)) -
              (Number(a.volume_panen) + Number(a.volume_bongkar))
          )
          .slice(0, 5);
      case "lowVolume":
        return [...delmarOnly]
          .sort(
            (a, b) =>
              (Number(a.volume_panen) + Number(a.volume_bongkar)) -
              (Number(b.volume_panen) + Number(b.volume_bongkar))
          )
          .slice(0, 5);
      default:
        return delmarOnly.slice(0, 5);
    }
  }, [result, types, isSuccess]);

  return (
    <Table
      size="small"
      columns={dataTableColumns}
      rowKey={(item, idx) => item.id || item.nopol || `row-${idx}`}
      dataSource={sortedData}
      pagination={false}
      loading={isLoading}
      scroll={{ x: "max-content" }}
    />
  );
}
