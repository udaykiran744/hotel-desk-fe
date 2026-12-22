import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseAccount } from './account-data.ts'

const customer = { userId: 22, email: 'customer@example.com', role: 'CUSTOMER', accountStatus: 'ACTIVE', createdAt: '2026-11-18T10:41:06.508053' }

test('accepts the current customer response without hotel assignments', () => {
  assert.deepEqual(parseAccount(customer), { userId: 22, email: 'customer@example.com', role: 'customer', hotels: [] })
})

test('rejects inactive, ambiguous, or unknown accounts', () => {
  assert.equal(parseAccount({ ...customer, accountStatus: 'INACTIVE' }), null)
  assert.equal(parseAccount({ ...customer, status: 'LOCKED' }), null)
  assert.equal(parseAccount({ ...customer, accountStatus: undefined }), null)
  assert.equal(parseAccount({ ...customer, role: 'SUPERUSER' }), null)
})

test('requires valid verified hotel assignments for property staff', () => {
  const staff = { ...customer, role: 'FRONT_DESK' }
  assert.deepEqual(parseAccount(staff)?.hotels, [])
  assert.equal(parseAccount({ ...staff, hotels: [{ hotelId: 1, hotelName: 'Hotel' }, { hotelId: 1, hotelName: 'Hotel' }] }), null)
  assert.deepEqual(parseAccount({ ...staff, hotels: [{ hotelId: 1, hotelName: 'Hotel' }] })?.hotels, [{ hotelId: 1, hotelName: 'Hotel' }])
})

test('preserves the existing status-based response contract', () => {
  assert.equal(parseAccount({ ...customer, accountStatus: undefined, status: 'ACTIVE' })?.role, 'customer')
})
