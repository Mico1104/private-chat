export type Gender = 'male' | 'female'

export type Pronouns = {
  subject: 'she' | 'he' | 'they'
  object: 'her' | 'him' | 'them'
  possessive: 'her' | 'his' | 'their'
  possessivePronoun: 'hers' | 'his' | 'theirs'
  reflexive: 'herself' | 'himself' | 'themselves'
  plural: boolean
}

export const NEUTRAL_PRONOUNS: Pronouns = {
  subject: 'they',
  object: 'them',
  possessive: 'their',
  possessivePronoun: 'theirs',
  reflexive: 'themselves',
  plural: true,
}

const SHE: Pronouns = {
  subject: 'she',
  object: 'her',
  possessive: 'her',
  possessivePronoun: 'hers',
  reflexive: 'herself',
  plural: false,
}

const HE: Pronouns = {
  subject: 'he',
  object: 'him',
  possessive: 'his',
  possessivePronoun: 'his',
  reflexive: 'himself',
  plural: false,
}

// Prefer the partner's own profile gender. Until it is known, fall back to the
// opposite of the signed-in user's gender (a male account talks about his
// partner as "she", a female account talks about her partner as "he"). With no
// gender at all we keep the neutral "they".
export function partnerPronouns(
  gender: Gender | null | undefined,
  partnerGender?: Gender | null,
): Pronouns {
  if (partnerGender === 'male') return HE
  if (partnerGender === 'female') return SHE
  if (gender === 'male') return SHE
  if (gender === 'female') return HE
  return NEUTRAL_PRONOUNS
}

// Simple present-tense agreement: "she knows" / "they know".
export function thirdPerson(pronouns: Pronouns, baseVerb: string) {
  return pronouns.plural ? baseVerb : `${baseVerb}s`
}
