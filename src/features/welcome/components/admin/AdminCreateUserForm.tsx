import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { StyledSelect } from '../../../../shared/ui/StyledSelect';
import type { Campaign } from '../../../cohorts/api/contracts';
import type { AdminRole } from '../../api/contracts';

interface AdminCreateUserFormProps {
  campaigns: Campaign[];
  onCreate: (input: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: AdminRole;
    campaignId: string;
  }) => Promise<void>;
}

export function AdminCreateUserForm({
  campaigns,
  onCreate,
}: AdminCreateUserFormProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('formador');
  const [campaignId, setCampaignId] = useState('');
  const [saving, setSaving] = useState(false);

  const requiresCampaign = role !== 'admin' && role !== 'staff';

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !email.trim() ||
      password.length < 8 ||
      (requiresCampaign && !campaignId)
    ) {
      return;
    }
    setSaving(true);
    try {
      await onCreate({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        role,
        campaignId,
      });
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="mb-4 rounded-xl border-2 border-atento-primary bg-white p-3.5 shadow-[3px_3px_0px_#0F172A] dark:border-slate-700 dark:bg-slate-900"
    >
      <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
        Crear nuevo usuario, rol y campaña
      </h2>
      <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-12">
        <input
          type="text"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          placeholder="Nombre"
          required
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:col-span-2"
        />
        <input
          type="text"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          placeholder="Apellido"
          required
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:col-span-2"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="correo@empresa.com"
          required
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:col-span-2"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña (mín. 8)"
          minLength={8}
          required
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:col-span-2"
        />
        <StyledSelect
          aria-label="Rol del nuevo usuario"
          value={role}
          onChange={(e) => setRole(e.target.value as AdminRole)}
          wrapperClassName="md:col-span-2"
        >
          <option value="gerente">Gerente</option>
          <option value="formador">Formador</option>
          <option value="asesor">Asesor</option>
          <option value="staff">Staff Atento</option>
          <option value="admin">Admin</option>
        </StyledSelect>
        <StyledSelect
          aria-label="Campaña del nuevo usuario"
          value={campaignId}
          onChange={(e) => setCampaignId(e.target.value)}
          required={requiresCampaign}
          wrapperClassName="md:col-span-1"
        >
          <option value="">
            {requiresCampaign ? 'Campaña *' : 'Sin campaña (opcional)'}
          </option>
          {campaigns.map((camp) => (
            <option key={camp.id} value={camp.id}>
              {camp.name}
            </option>
          ))}
        </StyledSelect>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border-2 border-atento-primary bg-[#E85A2A] px-3 py-1.5 text-xs font-bold text-white shadow-[2px_2px_0px_#0F172A] disabled:opacity-60 md:col-span-1"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden />
          <span>{saving ? '...' : 'Crear'}</span>
        </button>
      </div>
    </form>
  );
}
