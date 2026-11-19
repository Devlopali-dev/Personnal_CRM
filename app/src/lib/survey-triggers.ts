export const SURVEY_TRIGGERS = [
  'POSITIONING',
  'ACHIEVEMENT',
  'SATISFACTION_HOT',
  'SATISFACTION_COLD',
  'TRAINER_EVAL',
  'ORGANIZATION_EVAL',
  'NEEDS',
] as const;

export type SurveyTrigger = (typeof SURVEY_TRIGGERS)[number];

export const SURVEY_TRIGGER_LABELS: Record<SurveyTrigger, string> = {
  POSITIONING: 'Positionnement',
  ACHIEVEMENT: 'Évaluation des acquis',
  SATISFACTION_HOT: 'Satisfaction à chaud',
  SATISFACTION_COLD: 'Satisfaction à froid',
  TRAINER_EVAL: 'Évaluation du formateur',
  ORGANIZATION_EVAL: 'Évaluation de l\u2019organisation',
  NEEDS: 'Analyse des besoins',
};
