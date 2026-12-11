import { labelCls } from '../../lib/format';
import { GoldDivider } from './Ornaments';

interface Props {
  title: string;
  subtitle?: string;
  dark?: boolean;
}

export default function SectionTitle({ title, subtitle, dark = false }: Props) {
  return (
    <div className="mb-10 text-center">
      <h2 className={`font-heading text-3xl sm:text-4xl ${dark ? 'text-gold-300' : 'text-crimson-700'}`}>{title}</h2>
      {subtitle && (
        <p className={`${labelCls(subtitle)} mt-1 text-sm ${dark ? 'text-gold-300/70' : 'text-gold-600'}`}>{subtitle}</p>
      )}
      <GoldDivider className="mt-5" />
    </div>
  );
}
