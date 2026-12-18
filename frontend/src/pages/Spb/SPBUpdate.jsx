import React, { useEffect, useState } from 'react';
import { Form, message, Card, Spin } from 'antd';
import { useParams } from 'react-router-dom';
import SPBForm from '@/modules/SPBModule/Forms/SPBForm';
import { tradeRequest } from '@/request/tradeClient';

export default function SPBUpdate() {
    const { id } = useParams();
    const [form] = Form.useForm();
    const [initialValues, setInitialValues] = useState();
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const res = await tradeRequest.read({ entity: 'spb', id });
                setInitialValues(res?.result);
            } finally {
                setLoading(false);
            }
        })();
    }, [id]);

    const onSubmit = async (payload) => {
        try {
            const res = await tradeRequest.update({ entity: 'spb', id, jsonData: payload });
            if (res?.success) {
                message.success('SPB berhasil diupdate');
            }
        } catch (e) {
            message.error(e?.response?.data?.message || 'Gagal update SPB');
        }
    };

    if (loading) return <Spin />;

    return (
        <Card className="shadow-sm">
            <SPBForm form={form} initialValues={initialValues} onSubmit={onSubmit} submitText="Update" title="Permintaan Barang (SPB) - Ubah" />
        </Card>
    );
}
