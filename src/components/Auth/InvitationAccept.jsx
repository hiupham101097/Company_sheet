import { useState } from 'react';
import { api } from '../../services/api';

export default function InvitationAccept() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  async function activate(event) {
    event.preventDefault();
    setMessage('');
    if (password !== confirm) {
      setMessage('Hai mật khẩu chưa khớp.');
      return;
    }
    setSubmitting(true);
    try {
      await api.acceptInvitation({ token, password });
      window.history.replaceState(null, '', window.location.pathname);
      setPassword('');
      setConfirm('');
      setCompleted(true);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-surface-bg p-4 text-slate-800">
      <section className="w-full max-w-md rounded-2xl border border-pastel-200 bg-white p-6 shadow-soft sm:p-8">
        <h1 className="text-xl font-bold">Kích hoạt tài khoản OMNI ASSETS</h1>
        {completed ? <p role="status" className="mt-4">Đã thiết lập mật khẩu. Bạn có thể đăng nhập.</p> : token ? (
          <form className="mt-5 space-y-4" onSubmit={activate}>
            <label className="block text-sm font-semibold">
              Mật khẩu mới
              <input className="mt-1 w-full rounded-lg border border-slate-300 p-2.5" type="password" autoComplete="new-password"
                minLength={12} maxLength={256} required value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            <label className="block text-sm font-semibold">
              Nhập lại mật khẩu
              <input className="mt-1 w-full rounded-lg border border-slate-300 p-2.5" type="password" autoComplete="new-password"
                minLength={12} maxLength={256} required value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            </label>
            <p className="text-sm text-slate-600">Dùng ít nhất 12 ký tự.</p>
            {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
            <button type="submit" disabled={submitting} className="rounded-lg bg-pastel-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              {submitting ? 'Đang kích hoạt…' : 'Kích hoạt tài khoản'}
            </button>
          </form>
        ) : <p role="alert" className="mt-4">Liên kết đã thiếu mã kích hoạt. Hãy liên hệ quản trị viên để nhận liên kết mới.</p>}
        <a className="mt-5 inline-block text-sm font-semibold text-pastel-700 underline" href="/">Về trang đăng nhập</a>
      </section>
    </main>
  );
}
