import { Stethoscope, FlaskConical, Lightbulb, ClipboardCheck } from 'lucide-react';
import React from 'react';
import { MEDICAL_ENTITIES, type MedicalEntityLabel } from 'shared/constants/labels';

export { MEDICAL_ENTITIES, type MedicalEntityLabel };

export const MEDICAL_LABELS = {
  [MEDICAL_ENTITIES.CONDITION]: {
    id: MEDICAL_ENTITIES.CONDITION,
    shortLabel: 'Condition',
    color: 'rose',
    bg: '#fff1f2',
    border: '#e11d48',
    hover: '#ffe4e6',
    dotClass: 'bg-rose-500',
    accentBorderClass: 'border-l-rose-500',
    badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
    markClass: 'ann-mark-condition',
    description: 'ICD-10-CM',
    icon: React.createElement(Stethoscope, { className: 'h-3.5 w-3.5' }),
  },
  [MEDICAL_ENTITIES.MEDICATION]: {
    id: MEDICAL_ENTITIES.MEDICATION,
    shortLabel: 'Medication',
    color: 'blue',
    bg: '#eff6ff',
    border: '#2563eb',
    hover: '#dbeafe',
    dotClass: 'bg-blue-500',
    accentBorderClass: 'border-l-blue-500',
    badgeClass: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
    markClass: 'ann-mark-medication',
    description: 'RxNorm',
    icon: React.createElement(FlaskConical, { className: 'h-3.5 w-3.5' }),
  },
  [MEDICAL_ENTITIES.FINDING]: {
    id: MEDICAL_ENTITIES.FINDING,
    shortLabel: 'Finding',
    color: 'amber',
    bg: '#fffbeb',
    border: '#d97706',
    hover: '#fef3c7',
    dotClass: 'bg-amber-500',
    accentBorderClass: 'border-l-amber-500',
    badgeClass: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
    markClass: 'ann-mark-finding',
    description: 'SNOMED-CT',
    icon: React.createElement(Lightbulb, { className: 'h-3.5 w-3.5' }),
  },
  [MEDICAL_ENTITIES.PROCEDURE]: {
    id: MEDICAL_ENTITIES.PROCEDURE,
    shortLabel: 'Procedure',
    color: 'violet',
    bg: '#f5f3ff',
    border: '#7c3aed',
    hover: '#ede9fe',
    dotClass: 'bg-violet-500',
    accentBorderClass: 'border-l-violet-500',
    badgeClass: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20',
    markClass: 'ann-mark-procedure',
    description: 'CPT / SNOMED',
    icon: React.createElement(ClipboardCheck, { className: 'h-3.5 w-3.5' }),
  },
} as const;

export type LabelId = keyof typeof MEDICAL_LABELS;
export const LABEL_IDS = Object.keys(MEDICAL_LABELS) as LabelId[];
