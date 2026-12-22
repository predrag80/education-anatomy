import type { Pitanja } from './tipovi'
import { pitanjaSkelet } from './skelet'
import { pitanjaMisici } from './misici'
import { pitanjaOrgani } from './organi'

export const pitanja: Pitanja = { ...pitanjaSkelet, ...pitanjaMisici, ...pitanjaOrgani }
