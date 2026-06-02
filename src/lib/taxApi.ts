/**
 * Swiss Tax API Client
 *
 * Wraps the swisstaxcalculator API (github.com/devbrains-com/swisstaxcalculator).
 * Falls back to local tax.ts calculations when the API is unavailable.
 *
 * To enable API mode:
 *   1. Fork https://github.com/devbrains-com/swisstaxcalculator
 *   2. Add CORS headers to vercel.json (see below) and deploy to Vercel
 *   3. Set VITE_TAX_API_URL=https://your-deployment.vercel.app in .env.local
 *
 * vercel.json CORS config:
 * {
 *   "headers": [{ "source": "/api/(.*)", "headers": [
 *     { "key": "Access-Control-Allow-Origin", "value": "*" },
 *     { "key": "Access-Control-Allow-Methods", "value": "GET,POST,OPTIONS" },
 *     { "key": "Access-Control-Allow-Headers", "value": "Content-Type" }
 *   ]}]
 * }
 */

import type { KonfessionType, TaxCivilStatus } from './tax'
import {
  calculateIncomeTax,
  calculateRetirementTax,
  calculateCapitalWithdrawalTax,
  calculateRenteVsKapital,
} from './tax'

const TAX_API_URL: string | null = (import.meta as unknown as Record<string, Record<string, string>>)
  .env?.VITE_TAX_API_URL ?? null

// ─── API Types (compatible with swisstaxcalculator /api/taxes POST) ─────────

export type ApiRelationship = 's' | 'm' | 'rp' | 'c'
export type ApiConfession = 'without' | 'protestant' | 'catholic' | 'other'
export type ApiCalculationType = 'incomeAndWealth' | 'capital'

export interface ApiTaxPerson {
  age: number
  confession: ApiConfession
  incomeType: 'employee' | 'pension' | 'selfEmployed'
  income: number
}

export interface ApiTaxRequest {
  calculationType: ApiCalculationType
  year: number
  cantonId: string
  locationId?: number
  relationship: ApiRelationship
  children: number
  fortune: number
  persons: ApiTaxPerson[]
}

export interface ApiTaxResponse {
  taxesTotal: number
  details?: {
    grossIncome?: number
    netIncome?: number
  }
}

// ─── Canton → Default BFS Municipality ID (Kantonshauptort) ─────────────────

export const CANTON_DEFAULT_BFS: Record<string, number> = {
  AG: 4001,  // Aarau
  AI: 3101,  // Appenzell
  AR: 3001,  // Herisau
  BE: 351,   // Bern
  BL: 2829,  // Liestal
  BS: 2701,  // Basel
  FR: 2196,  // Fribourg
  GE: 6621,  // Genève
  GL: 1632,  // Glarus
  GR: 3901,  // Chur
  JU: 6740,  // Delémont
  LU: 1061,  // Luzern
  NE: 6458,  // Neuchâtel
  NW: 1501,  // Stans
  OW: 1401,  // Sarnen
  SG: 3203,  // St. Gallen
  SH: 2939,  // Schaffhausen
  SO: 2601,  // Solothurn
  SZ: 1301,  // Schwyz
  TG: 4461,  // Frauenfeld
  TI: 5002,  // Bellinzona
  UR: 1201,  // Altdorf
  VD: 5586,  // Lausanne
  VS: 6266,  // Sion
  ZG: 1711,  // Zug
  ZH: 261,   // Zürich
}

// ─── Type Mappings ────────────────────────────────────────────────────────────

function toApiRelationship(status: TaxCivilStatus): ApiRelationship {
  if (status === 'verheiratet') return 'm'
  if (status === 'partnerschaft') return 'rp'
  return 's'
}

function toApiConfession(k: KonfessionType): ApiConfession {
  if (k === 'reformiert') return 'protestant'
  if (k === 'katholisch' || k === 'christkatholisch') return 'catholic'
  if (k === 'anderes') return 'other'
  return 'without'
}

// ─── Cache ────────────────────────────────────────────────────────────────────

const cache = new Map<string, number>()

async function callApi(req: ApiTaxRequest): Promise<number | null> {
  if (!TAX_API_URL) return null
  const key = JSON.stringify(req)
  if (cache.has(key)) return cache.get(key)!
  try {
    const res = await fetch(`${TAX_API_URL}/api/taxes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: key,
    })
    if (!res.ok) return null
    const data: ApiTaxResponse = await res.json()
    const total = data.taxesTotal ?? null
    if (total !== null) cache.set(key, total)
    return total
  } catch {
    return null
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface TaxApiParams {
  canton: string
  status: TaxCivilStatus
  konfession: KonfessionType
  grossIncome: number
  fortune: number
  age: number
  children: number
  hasPK: boolean
  yearly3a: number
  has3a: boolean
  kirchensteuer: boolean
}

export interface TaxApiRetirementParams {
  canton: string
  status: TaxCivilStatus
  konfession: KonfessionType
  ahvMonthly: number
  pkMonthly: number
  kirchensteuer: boolean
}

export interface TaxApiCapitalParams {
  canton: string
  status: TaxCivilStatus
  amount: number
}

/** Calculates income tax — uses API if available, falls back to local calculation. */
export async function getIncomeTaxTotal(params: TaxApiParams): Promise<number> {
  if (TAX_API_URL) {
    const result = await callApi({
      calculationType: 'incomeAndWealth',
      year: new Date().getFullYear(),
      cantonId: params.canton,
      locationId: CANTON_DEFAULT_BFS[params.canton],
      relationship: toApiRelationship(params.status),
      children: params.children,
      fortune: params.fortune,
      persons: [{
        age: params.age,
        confession: toApiConfession(params.konfession),
        incomeType: 'employee',
        income: params.grossIncome,
      }],
    })
    if (result !== null) return result
  }
  const local = calculateIncomeTax(
    params.grossIncome, params.canton, params.status,
    params.hasPK, params.yearly3a, params.has3a, params.kirchensteuer, params.konfession,
  )
  return local.totalTax
}

/** Calculates retirement income tax — uses API if available, falls back to local. */
export async function getRetirementTaxTotal(params: TaxApiRetirementParams): Promise<number> {
  if (TAX_API_URL) {
    const annualIncome = params.ahvMonthly * 13 + params.pkMonthly * 12
    const result = await callApi({
      calculationType: 'incomeAndWealth',
      year: new Date().getFullYear(),
      cantonId: params.canton,
      locationId: CANTON_DEFAULT_BFS[params.canton],
      relationship: toApiRelationship(params.status),
      children: 0,
      fortune: 0,
      persons: [{
        age: 65,
        confession: toApiConfession(params.konfession),
        incomeType: 'pension',
        income: annualIncome,
      }],
    })
    if (result !== null) return result
  }
  const local = calculateRetirementTax(
    params.ahvMonthly, params.pkMonthly, params.canton, params.status,
    params.kirchensteuer, params.konfession,
  )
  return local.totalTax
}

/** Calculates capital withdrawal tax — uses API if available, falls back to local. */
export async function getCapitalWithdrawalTaxTotal(params: TaxApiCapitalParams): Promise<number> {
  if (TAX_API_URL) {
    const result = await callApi({
      calculationType: 'capital',
      year: new Date().getFullYear(),
      cantonId: params.canton,
      locationId: CANTON_DEFAULT_BFS[params.canton],
      relationship: toApiRelationship(params.status),
      children: 0,
      fortune: 0,
      persons: [{
        age: 65,
        confession: 'without',
        incomeType: 'pension',
        income: params.amount,
      }],
    })
    if (result !== null) return result
  }
  return calculateCapitalWithdrawalTax(params.amount, params.canton, params.status).totalTax
}

export { calculateRenteVsKapital }

/** Whether the API is configured (not necessarily reachable). */
export const isApiConfigured = !!TAX_API_URL
