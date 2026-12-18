import React from 'react';
import { Form, message, Card } from 'antd';
import SPBForm from '@/modules/SPBModule/Forms/SPBForm';
import { tradeRequest } from '@/request/tradeClient';

export default function SPBCreate() {
    const [form] = Form.useForm();

    const onSubmit = async (payload) => {
        try {
            const res = await tradeRequest.create({ entity: 'spb', jsonData: payload });
            if (res?.success) {
                message.success('SPB berhasil dibuat');
                form.resetFields();
            }
        } catch (e) {
            message.error(e?.response?.data?.message || 'Gagal membuat SPB');
        }
    };

    return (
        <Card className="shadow-sm">
            <SPBForm form={form} onSubmit={onSubmit} submitText="Simpan" title="Permintaan Barang (SPB) - Buat Baru" />
        </Card>
    );
}
