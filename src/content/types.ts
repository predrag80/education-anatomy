export type System = 'skeleton' | 'muscles' | 'organs'
export type Sex = 'm' | 'f'
export type Level = 'elementary' | 'high'

export interface BodyPart {
  /** Same name as in the 3D model, without the side suffix (__r, __l or __c) and sex suffix (__m or __f). */
  id: string
  name: string
  latin: string
  category: string
  /** How many there are in an adult body. */
  count: string
  elementary: string
  high: string
  /** Ids of the parts this one is related to. */
  related: string[]
  /** Whether it appears in the elementary-school quiz. */
  easy?: boolean
  /** Where the part is best seen from. Front by default. */
  view?: 'back' | 'side'
  /** Only for reproductive organs: which model has it. */
  sex?: Sex
  /** Colour in the 3D view. Bones have none. */
  color?: string
}
