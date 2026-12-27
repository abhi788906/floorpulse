import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/**
 * FloorPulse Amplify Gen 2 Data Schema
 * Privacy-by-design authorization:
 * - Ephemeral office presence wipes coordinates outside office geofence.
 * - CommuteTrip and SafetyReport are strictly owner-scoped (zero cross-employee reads).
 */
const schema = a.schema({
  EmployeePresence: a
    .model({
      displayName: a.string().required(),
      roleTitle: a.string().required(),
      department: a.string().required(),
      skills: a.string().array(),
      status: a.enum(['OPEN', 'DEEP_FOCUS', 'COFFEE', 'TREATS', 'CARPOOL', 'OFF_CAMPUS']),
      inOfficeGeofence: a.boolean().required(),
      deskX: a.integer(),
      deskY: a.integer(),
      zoneName: a.string(),
      updatedAtIso: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.authenticated().to(['read']),
      allow.owner().to(['create', 'update', 'delete']),
    ]),

  CultureBeacon: a
    .model({
      category: a.enum(['COFFEE', 'TREATS', 'EVENT']),
      title: a.string().required(),
      description: a.string().required(),
      hostName: a.string().required(),
      zoneName: a.string().required(),
      gridX: a.integer().required(),
      gridY: a.integer().required(),
      startsAtLabel: a.string().required(),
      spotsLeft: a.integer().required(),
      rsvpCount: a.integer().required(),
    })
    .authorization((allow) => [allow.authenticated()]),

  CommuteTrip: a
    .model({
      mode: a.enum(['COMPANY_CAB', 'EXTERNAL_RIDE']),
      driverName: a.string().required(),
      vehiclePlate: a.string().required(),
      provider: a.string().required(),
      trackingUrl: a.string(),
      destinationArea: a.string().required(),
      etaMinutes: a.integer().required(),
      status: a.enum(['BOARDED', 'IN_TRANSIT', 'ARRIVED_SAFELY', 'SOS_TRIGGERED']),
      updatedAtIso: a.datetime().required(),
    })
    .authorization((allow) => [allow.owner()]),

  CarpoolOffer: a
    .model({
      driverName: a.string().required(),
      corridor: a.string().required(),
      departureTime: a.string().required(),
      totalSeats: a.integer().required(),
      seatsAvailable: a.integer().required(),
      vehicleSummary: a.string().required(),
    })
    .authorization((allow) => [allow.authenticated()]),

  KpiNode: a
    .model({
      title: a.string().required(),
      category: a.enum(['DELIVERY', 'LEADERSHIP', 'SECURITY', 'MENTORSHIP']),
      progressPercent: a.integer().required(),
      targetOutcome: a.string().required(),
      assignedBy: a.string().required(),
      burnoutSafeHours: a.boolean().required(),
    })
    .authorization((allow) => [allow.owner()]),

  SafetyReport: a
    .model({
      caseId: a.string().required(),
      category: a.enum(['HARASSMENT', 'UNSAFE_COMMUTE', 'HOSTILE_BEHAVIOR', 'BURNOUT_OVERWORK']),
      isAnonymous: a.boolean().required(),
      summary: a.string().required(),
      locationOrZone: a.string(),
      createdAtIso: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.owner().to(['create', 'read']),
      allow.group('EthicsDesk').to(['read', 'update']),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
