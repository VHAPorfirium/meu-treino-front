import type { ProgramType } from '@/lib/types';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import { NavIcon } from '@/components/ui/nav-icons';

/** Ícone do tipo de programa, no meio de uma linha de texto ou sozinho. */
export function ProgramTypeIcon({
  programType,
  className = 'mr-1 inline-block h-3.5 w-3.5 align-[-2px]',
}: {
  programType: ProgramType;
  className?: string;
}) {
  return <NavIcon name={PROGRAM_TYPE_RULES[programType].icon} className={className} />;
}
