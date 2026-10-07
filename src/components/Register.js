import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../api/client';
import { usersApi } from '../api';
import ImagePickRow from './ImagePickRow';
import { SPECIALIZATIONS, initials } from '../lib/format';
import '../styles/app.css';

export default function Register() {
  const navigate = useNavigate();
  const toast = useToast();
  const { register, refreshUser } = useAuth();
  const [photo, setPhoto] = useState(null);
  const [logo, setLogo] = useState(null);
  const [form, setForm] = useState({
    name: '',
    specialization: SPECIALIZATIONS[0],
    email: '',
    password: '',
    phone: '',
    clinic_name: '',
    clinic_address: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return toast.error('Add your name to continue.');
    if (!form.email.trim()) return toast.error('Add a work email to continue.');
    if (form.password.length < 8) return toast.error('Use a password of at least 8 characters.');
    if (!form.phone.trim()) return toast.error('Add a phone number to continue.');

    setBusy(true);
    setError('');
    try {
      await register({
        name: /^dr\b/i.test(name) ? name : `Dr. ${name}`,
        email: form.email.trim(),
        password: form.password,
        specialization: form.specialization,
        phone: `+91 ${form.phone.trim()}`,
        clinic_name: form.clinic_name.trim() || null,
        clinic_address: form.clinic_address.trim() || null,
      });
      // Registration signs the account in, so the images can upload straight away.
      const uploads = [photo && usersApi.uploadPhoto(photo), logo && usersApi.uploadLogo(logo)].filter(Boolean);
      if (uploads.length) {
        const results = await Promise.allSettled(uploads);
        await refreshUser().catch(() => {});
        const failed = results.find((r) => r.status === 'rejected');
        if (failed) {
          toast.error(`Account created, but an upload failed: ${errorMessage(failed.reason)}. Add it from Settings.`);
          navigate('/home', { replace: true });
          return undefined;
        }
      }
      toast('Practice registered. Welcome to MedScribe.');
      navigate('/home', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Registration failed'));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <div className="auth-page">
      <form className="auth-card form" style={{ gap: 15 }} onSubmit={handleSubmit}>
        <div>
          <span className="kicker kicker-brand" style={{ fontSize: 11 }}>Step 1 of 1</span>
          <h1 className="auth-title" style={{ fontSize: 25, marginTop: 7 }}>Register your practice</h1>
          <p className="body mt-8" style={{ fontSize: 14 }}>
            These details brand every asset MedScribe generates. Your name, photo and clinic lockup appear on carousels
            and posts. Fields marked <span className="req">*</span> are required.
          </p>
        </div>

        <ImagePickRow
          kind="photo"
          title="Profile photo"
          hint="Upload a profile photo"
          fallback={initials(form.name)}
          file={photo}
          onPick={setPhoto}
        />

        <div>
          <label className="label" htmlFor="name">Full name <span className="req">*</span></label>
          <input id="name" className="input" value={form.name} onChange={set('name')} placeholder="Dr. Ananya Mehta" />
        </div>
        <div>
          <label className="label" htmlFor="spec">Specialization <span className="req">*</span></label>
          <select id="spec" className="select" value={form.specialization} onChange={set('specialization')}>
            {SPECIALIZATIONS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="email">Work email <span className="req">*</span></label>
          <input id="email" className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="rahul.verma@clinic.in" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password <span className="req">*</span></label>
          <input id="password" className="input" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="At least 8 characters" />
        </div>
        <div>
          <label className="label" htmlFor="phone">Phone <span className="req">*</span></label>
          <div className="row gap-8">
            <span className="phone-prefix">+91</span>
            <input id="phone" className="input" type="tel" value={form.phone} onChange={set('phone')} placeholder="98200 00000" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="clinic">Clinic name</label>
          <input id="clinic" className="input" value={form.clinic_name} onChange={set('clinic_name')} placeholder="Mumbai Heart Clinic" />
        </div>
        <div>
          <label className="label" htmlFor="address">Clinic address</label>
          <textarea id="address" className="textarea" value={form.clinic_address} onChange={set('clinic_address')} placeholder="Shop 4, Sunbeam Chambers, Bandra West, Mumbai 400050" />
        </div>

        <ImagePickRow
          kind="logo"
          title="Clinic logo"
          hint="Upload your clinic logo"
          file={logo}
          onPick={setLogo}
        />

        {error && <div className="banner banner-error">{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <button type="button" className="btn btn-ghost btn-block btn-md" onClick={() => navigate('/login')}>
          Back to sign in
        </button>
      </form>
    </div>
  );
}
