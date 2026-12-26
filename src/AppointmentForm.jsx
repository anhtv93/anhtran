import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';

// Intl.DateTimeFormat is expensive to construct, so build it once.
const HCM_DATE_TIME_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

const getHoChiMinhDateTime = () => {
  const parts = HCM_DATE_TIME_FORMAT.formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
    second: Number(values.second),
  };
};

const isFutureHoChiMinhSlot = (date, time, now = Date.now()) =>
  Date.parse(`${date}T${time}:00+07:00`) > now;

const getFutureAppointmentSlots = (date, now = Date.now()) => {
  if (!date) return [];
  return Array.from({ length: 20 }, (_, index) => {
    const hour = String(9 + Math.floor(index / 2)).padStart(2, '0');
    const minute = index % 2 ? '30' : '00';
    return `${hour}:${minute}`;
  }).filter((time) => isFutureHoChiMinhSlot(date, time, now));
};

const addOneHoChiMinhDay = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
};

const getNextAvailableAppointmentDate = () => {
  const today = getHoChiMinhDateTime().date;
  return getFutureAppointmentSlots(today).length ? today : addOneHoChiMinhDay(today);
};

const AppointmentForm = React.memo(({ activeContactRouteId }) => {
  const [isAppointmentSubmitting, setIsAppointmentSubmitting] = useState(false);
  const [appointmentStatus, setAppointmentStatus] = useState({ type: '', message: '' });
  const [fileName, setFileName] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(getNextAvailableAppointmentDate);
  const [appointmentNow, setAppointmentNow] = useState(() => Date.now());
  const [appointmentTime, setAppointmentTime] = useState(() => {
    const today = getHoChiMinhDateTime().date;
    return getFutureAppointmentSlots(today)[0] || '';
  });
  const appointmentSlots = useMemo(
    () => getFutureAppointmentSlots(appointmentDate, appointmentNow),
    [appointmentDate, appointmentNow]
  );
  // Recomputed on the same 30s tick as the slots so the date picker's minimum stays correct.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const minDate = useMemo(() => getHoChiMinhDateTime().date, [appointmentNow]);
  const appointmentHours = useMemo(
    () => [...new Set(appointmentSlots.map((slot) => slot.slice(0, 2)))],
    [appointmentSlots]
  );
  const appointmentMinutes = useMemo(
    () => appointmentSlots
      .filter((slot) => slot.startsWith(`${appointmentTime.slice(0, 2)}:`))
      .map((slot) => slot.slice(3)),
    [appointmentSlots, appointmentTime]
  );

  useEffect(() => {
    const intervalId = window.setInterval(() => setAppointmentNow(Date.now()), 30_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const today = getHoChiMinhDateTime().date;
    if (!appointmentSlots.length && appointmentDate === today) {
      const nextDate = addOneHoChiMinhDay(today);
      setAppointmentDate(nextDate);
      setAppointmentTime(getFutureAppointmentSlots(nextDate)[0] || '');
      return;
    }
    if (!appointmentSlots.includes(appointmentTime)) {
      setAppointmentTime(appointmentSlots[0] || '');
    }
  }, [appointmentDate, appointmentSlots, appointmentTime]);

  const handleAppointmentSubmit = useCallback(async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const jdFile = values.get('jd');
    const maxFileSize = 3 * 1024 * 1024;

    if (!appointmentDate || !appointmentTime || !isFutureHoChiMinhSlot(appointmentDate, appointmentTime)) {
      setAppointmentStatus({ type: 'error', message: 'Vui lòng chọn thời gian trong tương lai.' });
      return;
    }

    const requiredValues = ['company', 'contactName', 'phone', 'message'];
    if (requiredValues.some((name) => !String(values.get(name) || '').trim())) {
      setAppointmentStatus({ type: 'error', message: 'Vui lòng điền đầy đủ thông tin bắt buộc.' });
      return;
    }

    if (!/^\d{10}$/.test(String(values.get('phone') || ''))) {
      setAppointmentStatus({ type: 'error', message: 'Số điện thoại cần có đúng 10 chữ số.' });
      return;
    }

    if (jdFile instanceof File && jdFile.size > maxFileSize) {
      setAppointmentStatus({ type: 'error', message: 'JD vượt quá giới hạn 3 MB.' });
      return;
    }

    setIsAppointmentSubmitting(true);
    setAppointmentStatus({ type: '', message: '' });

    try {
      let attachment = null;
      if (jdFile instanceof File && jdFile.size > 0) {
        const extension = jdFile.name.split('.').pop()?.toLowerCase();
        if (!['pdf', 'doc', 'docx'].includes(extension)) {
          throw new Error('Chỉ nhận file PDF, DOC hoặc DOCX.');
        }
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Không đọc được file JD.'));
          reader.readAsDataURL(jdFile);
        });
        attachment = {
          name: jdFile.name,
          type: jdFile.type,
          contentBase64: dataUrl.split(',')[1] || '',
        };
      }

      const response = await fetch('/api/appointment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: activeContactRouteId,
          date: appointmentDate,
          time: appointmentTime,
          company: values.get('company'),
          contactName: values.get('contactName'),
          phone: values.get('phone'),
          message: values.get('message'),
          ref_code: values.get('ref_code'),
          attachment,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (result.error === 'APPOINTMENT_IN_PAST') {
          throw new Error('Thời gian vừa chọn đã qua. Vui lòng chọn lại.');
        }
        if (response.status === 429) throw new Error('Bạn đã gửi nhiều lần liên tiếp. Vui lòng thử lại sau ít phút.');
        throw new Error(result.error === 'SMTP_AUTH_MISSING' || result.error === 'SMTP_HOST_MISSING'
          ? 'Máy chủ email chưa được cấu hình.'
          : 'Chưa gửi được yêu cầu. Vui lòng thử lại sau.');
      }

      form.reset();
      setFileName('');
      const nextDate = getNextAvailableAppointmentDate();
      setAppointmentDate(nextDate);
      setAppointmentTime(getFutureAppointmentSlots(nextDate)[0] || '');
      setAppointmentStatus({ type: 'success', message: 'Đã gửi yêu cầu đặt lịch.' });
    } catch (error) {
      setAppointmentStatus({
        type: 'error',
        message: error instanceof Error && !(error instanceof TypeError) ? error.message : 'Chưa gửi được yêu cầu. Vui lòng thử lại sau.',
      });
    } finally {
      setIsAppointmentSubmitting(false);
    }
  }, [activeContactRouteId, appointmentDate, appointmentTime]);

  return (
    <form className="pf-form" onSubmit={handleAppointmentSubmit}>
      <h3 className="full">Đặt lịch hẹn</h3>
      <span className="pf-sr" aria-hidden="true"><input name="ref_code" tabIndex={-1} autoComplete="off" /></span> {/* bẫy robot: người thật không thấy ô này */}
      <label>Ngày
        <input type="date" name="date" required min={minDate} value={appointmentDate}
          onChange={(e) => { setAppointmentDate(e.target.value); setAppointmentTime(getFutureAppointmentSlots(e.target.value)[0] || ''); }} />
      </label>
      <label>Giờ
        <select value={appointmentTime.slice(0, 2)} disabled={!appointmentHours.length}
          onChange={(e) => { const slot = appointmentSlots.find((s) => s.startsWith(`${e.target.value}:`)); if (slot) setAppointmentTime(slot); }}>
          {appointmentHours.length ? appointmentHours.map((h) => <option key={h} value={h}>{h}</option>) : <option value="">--</option>}
        </select>
      </label>
      <label>Phút
        <select value={appointmentTime.slice(3)} disabled={!appointmentMinutes.length}
          onChange={(e) => setAppointmentTime(`${appointmentTime.slice(0, 2)}:${e.target.value}`)}>
          {appointmentMinutes.length ? appointmentMinutes.map((m) => <option key={m} value={m}>{m}</option>) : <option value="">--</option>}
        </select>
      </label>
      <label>Công ty<input name="company" autoComplete="organization" placeholder="Tên công ty" required /></label>
      <label>Người liên hệ<input name="contactName" autoComplete="name" placeholder="Họ và tên" required /></label>
      <label>Số điện thoại
        <input type="tel" name="phone" autoComplete="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} title="Nhập đúng 10 chữ số" placeholder="(000) 000-0000" required
          onChange={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 10); }} />
      </label>
      <label className="full">Nội dung<textarea name="message" rows={3} maxLength={4000} placeholder="Nội dung cần trao đổi" required /></label>
      <label className="full">JD (không bắt buộc, tối đa 3 MB)
        <span className="pf-file">
          <input type="file" name="jd" accept=".pdf,.doc,.docx" onChange={(e) => setFileName(e.target.files?.[0]?.name || '')} />
          <span className="pf-file__button" aria-hidden="true">Chọn tệp</span>
          <span className="pf-file__name">{fileName || 'PDF, DOC hoặc DOCX'}</span>
        </span>
      </label>
      <button type="submit" className="pf-btn full" disabled={isAppointmentSubmitting || !appointmentTime}>
        <CalendarCheck size={18} /> {isAppointmentSubmitting ? 'Đang gửi…' : 'Gửi yêu cầu đặt lịch'}
      </button>
      {appointmentStatus.message && <p className={`full pf-form__status is-${appointmentStatus.type}`} role={appointmentStatus.type === 'error' ? 'alert' : 'status'}>{appointmentStatus.message}</p>}
    </form>
  );
});
AppointmentForm.displayName = 'AppointmentForm';

export default AppointmentForm;
