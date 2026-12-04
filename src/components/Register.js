import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../api/client';
import { authApi, usersApi } from '../api';
import ImagePickRow from './ImagePickRow';
import BrandColorPanel from './BrandColorPanel';
import { CodeStep } from './Login';
import { SPECIALIZATIONS, initials } from '../lib/format';
import { PASSWORD_MAX, PASSWORD_RULE, passwordProblem } from '../lib/password';
import '../styles/app.css';

export default function Register() {
  const navigate = useNavigate();
  const toast = useToast();
  const { register, verifyRegistration, refreshUser } = useAuth();
  // Set once the form is accepted: the account waits for the code emailed to this address.
  const [challenge, setChallenge] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [logo, setLogo] = useState(null);
  // Optional: carousels without a background photo are drawn in these colours.
  const [brand, setBrand] = useState({ brand_colors: [], brand_gradient: null, brand_gradients: [] });
  const [form, setForm] = useState({
    name: '',
    specialization: SPECIALIZATIONS[0],
    email: '',
    password: '',
    phone: '',
    clinic_name: '',
    clinic_address: '',
    reception_phone: '',
    reception_email: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return toast.error('Add your name to continue.');
    if (!form.email.trim()) return toast.error('Add a work email to continue.');
    const passwordIssue = passwordProblem(form.password);
    if (passwordIssue) return toast.error(passwordIssue);
    if (!form.phone.trim()) return toast.error('Add a phone number to continue.');

    setBusy(true);
    setError('');
    try {
      setChallenge(await register({
        name: /^dr\b/i.test(name) ? name : `Dr. ${name}`,
        email: form.email.trim(),
        password: form.password,
        specialization: form.specialization,
        phone: `+91 ${form.phone.trim()}`,
        clinic_name: form.clinic_name.trim() || null,
        clinic_address: form.clinic_address.trim() || null,
        // The clinic's front desk: shown on every carousel's closing slide.
        reception_phone: form.reception_phone.trim() ? `+91 ${form.reception_phone.trim()}` : null,
        reception_email: form.reception_email.trim() || null,
        brand: brand.brand_colors.length || brand.brand_gradients.length ? brand : null,
      }));
    } catch (err) {
      setError(errorMessage(err, 'Registration failed'));
    }
    setBusy(false);
    return undefined;
  };

  // The code verified: the account exists and is signed in, so the images can upload now.
  const finish = async () => {
    try {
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
      toast('Email verified. Welcome to DoCore.');
      navigate('/home', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
      navigate('/home', { replace: true });
    }
    return undefined;
  };

  if (challenge) {
    return (
      <div className="auth-page">
        <CodeStep
          challenge={challenge}
          verify={verifyRegistration}
          resend={authApi.resendRegistrationCode}
          onVerified={finish}
          onBack={(message) => {
            setChallenge(null);
            setError(message);
          }}
          kicker="Verify your email"
          minutes={Math.round((challenge.expires_in || 600) / 60)}
          codeLabel="Verification code"
          submitLabel="Verify and create account"
          backLabel="Edit my details"
        />
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="auth-card form" style={{ gap: 15 }} onSubmit={handleSubmit}>
        <div>
          <span className="kicker kicker-brand" style={{ fontSize: 11 }}>Step 1 of 2</span>
          <h1 className="auth-title" style={{ fontSize: 25, marginTop: 7 }}>Register your practice</h1>
          <p className="body mt-8" style={{ fontSize: 14 }}>
            These details brand every asset DoCore generates. Your name, photo and clinic lockup appear on carousels
            and posts. Next, we email you a code to verify your address. Fields marked <span className="req">*</span> are required.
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
          <input id="password" className="input" type="password" autoComplete="new-password" maxLength={PASSWORD_MAX} value={form.password} onChange={set('password')} placeholder="At least 8 characters" aria-describedby="password-rule" />
          <p className="note" id="password-rule">{PASSWORD_RULE}</p>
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
        <div>
          <label className="label" htmlFor="reception-phone">Reception phone</label>
          <div className="row gap-8">
            <span className="phone-prefix">+91</span>
            <input id="reception-phone" className="input" type="tel" value={form.reception_phone} onChange={set('reception_phone')} placeholder="22 2640 0000" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="reception-email">Reception email</label>
          <input id="reception-email" className="input" type="email" value={form.reception_email} onChange={set('reception_email')} placeholder="reception@clinic.in" />
          <p className="note">Patients see these on your carousels&apos; closing slide.</p>
        </div>

        <ImagePickRow
          kind="logo"
          title="Clinic logo"
          hint="Upload your clinic logo"
          file={logo}
          onPick={setLogo}
        />

        <div className="card">
          <span className="label">Brand colours</span>
          <p className="fine" style={{ margin: '2px 0 12px' }}>
            Optional. Choose up to 8 colours and up to 6 gradients. Carousels that don&apos;t use a background photo are drawn in your main gradient, and the Content Studio offers all of them.
            You can change them later in Settings &rarr; Brand.
          </p>
          <BrandColorPanel value={brand} onChange={setBrand} disabled={busy} multipleGradients />
        </div>

        {error && <div className="banner banner-error">{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? 'Sending code…' : 'Continue'}
        </button>
        <button type="button" className="btn btn-ghost btn-block btn-md" onClick={() => navigate('/login')}>
          Back to sign in
        </button>
      </form>
    </div>
  );
}
