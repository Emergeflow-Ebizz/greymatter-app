import { useState } from 'react';
import { initials } from '../lib/format';

// Doctor photo when one is uploaded, otherwise initials.
export default function Avatar({ user, className = '' }) {
  const [broken, setBroken] = useState(false);
  if (user?.photo_url && !broken) {
    return (
      <img src={user.photo_url} alt="" className={`avatar avatar-img ${className}`} onError={() => setBroken(true)} />
    );
  }
  return <span className={`avatar ${className}`}>{initials(user?.name)}</span>;
}
