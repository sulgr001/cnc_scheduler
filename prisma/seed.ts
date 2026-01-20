import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

// String-based enum values (matching schema comments)
const Role = {
  USER: 'USER',
  EDITOR: 'EDITOR',
  ADMIN: 'ADMIN',
} as const

const PartStatus = {
  IN_PRODUCTION: 'IN_PRODUCTION',
  ON_HOLD: 'ON_HOLD',
  IN_PROCESS_DEVELOPMENT: 'IN_PROCESS_DEVELOPMENT',
} as const

const SkillType = {
  MACHINE: 'MACHINE',
  PROCESS: 'PROCESS',
} as const

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // ============================================================================
  // MACHINE GROUPS
  // ============================================================================
  console.log('Creating machine groups...')
  const groups = await Promise.all([
    prisma.machineGroup.create({
      data: { name: 'Okuma Cells', description: 'Okuma CNC turning centers' },
    }),
    prisma.machineGroup.create({
      data: { name: 'Mill/Turn', description: 'Mill-turn combination machines' },
    }),
    prisma.machineGroup.create({
      data: { name: 'Vertical Mills', description: 'Vertical machining centers' },
    }),
    prisma.machineGroup.create({
      data: { name: 'Horizontal Mills', description: 'Horizontal machining centers' },
    }),
    prisma.machineGroup.create({
      data: { name: 'Swiss Lathes', description: 'Swiss-type CNC lathes' },
    }),
  ])

  // ============================================================================
  // MACHINES (30 total)
  // ============================================================================
  console.log('Creating 30 machines...')
  const machineData = [
    // Okuma Cells (8)
    { name: 'OKU-01', description: 'Okuma LB3000', groupId: groups[0].id },
    { name: 'OKU-02', description: 'Okuma LB3000', groupId: groups[0].id },
    { name: 'OKU-03', description: 'Okuma LB4000', groupId: groups[0].id },
    { name: 'OKU-04', description: 'Okuma LB4000', groupId: groups[0].id },
    { name: 'OKU-05', description: 'Okuma LU3000', groupId: groups[0].id },
    { name: 'OKU-06', description: 'Okuma LU3000', groupId: groups[0].id },
    { name: 'OKU-07', description: 'Okuma Genos L300', groupId: groups[0].id },
    { name: 'OKU-08', description: 'Okuma Genos L300', groupId: groups[0].id },
    // Mill/Turn (6)
    { name: 'MT-01', description: 'DMG Mori NTX 1000', groupId: groups[1].id },
    { name: 'MT-02', description: 'DMG Mori NTX 1000', groupId: groups[1].id },
    { name: 'MT-03', description: 'DMG Mori NTX 2000', groupId: groups[1].id },
    { name: 'MT-04', description: 'Mazak Integrex i-200', groupId: groups[1].id },
    { name: 'MT-05', description: 'Mazak Integrex i-200', groupId: groups[1].id },
    { name: 'MT-06', description: 'Mazak Integrex i-300', groupId: groups[1].id },
    // Vertical Mills (8)
    { name: 'VM-01', description: 'Haas VF-2', groupId: groups[2].id },
    { name: 'VM-02', description: 'Haas VF-2', groupId: groups[2].id },
    { name: 'VM-03', description: 'Haas VF-3', groupId: groups[2].id },
    { name: 'VM-04', description: 'Haas VF-4', groupId: groups[2].id },
    { name: 'VM-05', description: 'Makino PS95', groupId: groups[2].id },
    { name: 'VM-06', description: 'Makino PS95', groupId: groups[2].id },
    { name: 'VM-07', description: 'Makino a51nx', groupId: groups[2].id },
    { name: 'VM-08', description: 'Makino a51nx', groupId: groups[2].id },
    // Horizontal Mills (4)
    { name: 'HM-01', description: 'Mazak HCN-5000', groupId: groups[3].id },
    { name: 'HM-02', description: 'Mazak HCN-5000', groupId: groups[3].id },
    { name: 'HM-03', description: 'Mazak HCN-6000', groupId: groups[3].id },
    { name: 'HM-04', description: 'Mazak HCN-6000', groupId: groups[3].id },
    // Swiss Lathes (4)
    { name: 'SW-01', description: 'Citizen L20', groupId: groups[4].id },
    { name: 'SW-02', description: 'Citizen L20', groupId: groups[4].id },
    { name: 'SW-03', description: 'Star SR-20', groupId: groups[4].id },
    { name: 'SW-04', description: 'Star SR-20', groupId: groups[4].id },
  ]

  const machines = await Promise.all(
    machineData.map((m) => prisma.machine.create({ data: m }))
  )
  console.log(`Created ${machines.length} machines`)

  // ============================================================================
  // PROCESSES
  // ============================================================================
  console.log('Creating processes...')
  const processes = await Promise.all([
    prisma.process.create({ data: { name: 'CNC Operator', description: 'Basic CNC machine operation' } }),
    prisma.process.create({ data: { name: 'Tool Changer', description: 'Qualified to change tooling and consumables' } }),
    prisma.process.create({ data: { name: 'Prove-Out', description: 'Qualified for first-article prove-out runs' } }),
    prisma.process.create({ data: { name: 'Setup', description: 'Qualified for machine setup and changeover' } }),
    prisma.process.create({ data: { name: 'Maintenance', description: 'Basic maintenance and cleaning' } }),
    prisma.process.create({ data: { name: 'Repair', description: 'Machine repair and troubleshooting' } }),
    prisma.process.create({ data: { name: 'Quality Inspector', description: 'In-process quality inspection' } }),
    prisma.process.create({ data: { name: 'Lead', description: 'Shift lead responsibilities' } }),
  ])
  console.log(`Created ${processes.length} processes`)

  // Link CNC Operator process as required for all machines
  await Promise.all(
    machines.map((m) =>
      prisma.machineProcess.create({
        data: {
          machineId: m.id,
          processId: processes[0].id, // CNC Operator
          required: true,
        },
      })
    )
  )

  // ============================================================================
  // SHIFT TEMPLATES
  // ============================================================================
  console.log('Creating shift templates...')
  const shifts = await Promise.all([
    // Day Shift: 5am-2:30pm, Mon-Fri
    prisma.shiftTemplate.create({
      data: {
        name: 'Day Shift',
        startTime: '05:00',
        endTime: '14:30',
        daysOfWeek: JSON.stringify([0, 1, 2, 3, 4]), // Mon-Fri
        isToolChange: false,
        requiredPeople: 1,
      },
    }),
    // Night Shift: 2:30pm-12:00am, Mon-Fri
    prisma.shiftTemplate.create({
      data: {
        name: 'Night Shift',
        startTime: '14:30',
        endTime: '00:00',
        daysOfWeek: JSON.stringify([0, 1, 2, 3, 4]), // Mon-Fri
        isToolChange: false,
        requiredPeople: 1,
      },
    }),
    // Weekend Day Shift (regular, only opens after tool change filled)
    prisma.shiftTemplate.create({
      data: {
        name: 'Weekend Day',
        startTime: '05:00',
        endTime: '14:30',
        daysOfWeek: JSON.stringify([5, 6]), // Sat-Sun
        isToolChange: false,
        requiredPeople: 1,
      },
    }),
    // Weekend Night Shift (regular, only opens after tool change filled)
    prisma.shiftTemplate.create({
      data: {
        name: 'Weekend Night',
        startTime: '14:30',
        endTime: '00:00',
        daysOfWeek: JSON.stringify([5, 6]), // Sat-Sun
        isToolChange: false,
        requiredPeople: 1,
      },
    }),
    // Tool Change AM: 6am-8am Sat/Sun
    prisma.shiftTemplate.create({
      data: {
        name: 'Tool Change AM',
        startTime: '06:00',
        endTime: '08:00',
        daysOfWeek: JSON.stringify([5, 6]), // Sat-Sun
        isToolChange: true,
        requiredPeople: 2,
      },
    }),
    // Tool Change PM: 4pm-6pm Sat/Sun
    prisma.shiftTemplate.create({
      data: {
        name: 'Tool Change PM',
        startTime: '16:00',
        endTime: '18:00',
        daysOfWeek: JSON.stringify([5, 6]), // Sat-Sun
        isToolChange: true,
        requiredPeople: 2,
      },
    }),
  ])
  console.log(`Created ${shifts.length} shift templates`)

  // ============================================================================
  // USERS
  // ============================================================================
  console.log('Creating users...')
  const passwordHash = await bcrypt.hash('password123', 10)

  const users = await Promise.all([
    // Admin
    prisma.user.create({
      data: {
        email: 'admin@cnc-shop.com',
        passwordHash,
        name: 'Admin User',
        phone: '+15551234567',
        role: Role.ADMIN,
        canEnterAnyCounts: true,
        phoneVerified: true,
      },
    }),
    // Editors
    prisma.user.create({
      data: {
        email: 'supervisor1@cnc-shop.com',
        passwordHash,
        name: 'Mike Johnson',
        phone: '+15551234568',
        role: Role.EDITOR,
        canEnterAnyCounts: true,
        phoneVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'supervisor2@cnc-shop.com',
        passwordHash,
        name: 'Sarah Williams',
        phone: '+15551234569',
        role: Role.EDITOR,
        canEnterAnyCounts: true,
        phoneVerified: true,
      },
    }),
    // Operators
    prisma.user.create({
      data: {
        email: 'operator1@cnc-shop.com',
        passwordHash,
        name: 'John Smith',
        phone: '+15551234570',
        role: Role.USER,
        phoneVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'operator2@cnc-shop.com',
        passwordHash,
        name: 'Emily Davis',
        phone: '+15551234571',
        role: Role.USER,
        phoneVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'operator3@cnc-shop.com',
        passwordHash,
        name: 'Robert Brown',
        phone: '+15551234572',
        role: Role.USER,
        phoneVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'operator4@cnc-shop.com',
        passwordHash,
        name: 'Lisa Martinez',
        phone: '+15551234573',
        role: Role.USER,
        phoneVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'operator5@cnc-shop.com',
        passwordHash,
        name: 'David Wilson',
        phone: '+15551234574',
        role: Role.USER,
        phoneVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'operator6@cnc-shop.com',
        passwordHash,
        name: 'Jennifer Taylor',
        phone: '+15551234575',
        role: Role.USER,
        phoneVerified: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'operator7@cnc-shop.com',
        passwordHash,
        name: 'Chris Anderson',
        phone: '+15551234576',
        role: Role.USER,
        phoneVerified: true,
      },
    }),
  ])
  console.log(`Created ${users.length} users`)

  // Assign skills to operators
  const [admin, sup1, sup2, op1, op2, op3, op4, op5, op6, op7] = users

  // Give all operators CNC Operator process skill
  const operatorUsers = [op1, op2, op3, op4, op5, op6, op7, sup1, sup2]
  await Promise.all(
    operatorUsers.map((u) =>
      prisma.userSkill.create({
        data: {
          userId: u.id,
          type: SkillType.PROCESS,
          processId: processes[0].id, // CNC Operator
        },
      })
    )
  )

  // Assign machine-specific skills
  // Op1: OKU machines
  await Promise.all(
    machines.slice(0, 8).map((m) =>
      prisma.userSkill.create({
        data: { userId: op1.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )

  // Op2: Mill/Turn machines
  await Promise.all(
    machines.slice(8, 14).map((m) =>
      prisma.userSkill.create({
        data: { userId: op2.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )

  // Op3: Vertical Mills
  await Promise.all(
    machines.slice(14, 22).map((m) =>
      prisma.userSkill.create({
        data: { userId: op3.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )

  // Op4: Horizontal Mills + some Okuma
  await Promise.all(
    [...machines.slice(22, 26), ...machines.slice(0, 4)].map((m) =>
      prisma.userSkill.create({
        data: { userId: op4.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )

  // Op5: Swiss Lathes + Mill/Turn
  await Promise.all(
    [...machines.slice(26, 30), ...machines.slice(8, 14)].map((m) =>
      prisma.userSkill.create({
        data: { userId: op5.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )

  // Op6 & Op7: cross-trained on many machines
  await Promise.all(
    machines.slice(0, 15).map((m) =>
      prisma.userSkill.create({
        data: { userId: op6.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )
  await Promise.all(
    machines.slice(15, 30).map((m) =>
      prisma.userSkill.create({
        data: { userId: op7.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )

  // Supervisors: qualified on all machines
  await Promise.all(
    machines.map((m) =>
      prisma.userSkill.create({
        data: { userId: sup1.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )
  await Promise.all(
    machines.map((m) =>
      prisma.userSkill.create({
        data: { userId: sup2.id, type: SkillType.MACHINE, machineId: m.id },
      })
    )
  )

  // Give some operators Tool Changer skill
  await Promise.all(
    [op1, op2, op5, sup1, sup2].map((u) =>
      prisma.userSkill.create({
        data: { userId: u.id, type: SkillType.PROCESS, processId: processes[1].id },
      })
    )
  )

  // Give some operators Prove-Out skill
  await Promise.all(
    [op2, op6, sup1, sup2].map((u) =>
      prisma.userSkill.create({
        data: { userId: u.id, type: SkillType.PROCESS, processId: processes[2].id },
      })
    )
  )

  // ============================================================================
  // PARTS
  // ============================================================================
  console.log('Creating parts...')
  const parts = await Promise.all([
    prisma.part.create({
      data: {
        partNumber: 'PN-1001',
        description: 'Aerospace Bracket Assembly',
        status: PartStatus.IN_PRODUCTION,
        priority: 1,
        customer: 'Boeing',
        dueDate: new Date('2024-02-15'),
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-1002',
        description: 'Medical Implant Housing',
        status: PartStatus.IN_PRODUCTION,
        priority: 2,
        customer: 'Stryker',
        dueDate: new Date('2024-02-20'),
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-1003',
        description: 'Automotive Transmission Gear',
        status: PartStatus.IN_PRODUCTION,
        priority: 3,
        customer: 'Ford',
        dueDate: new Date('2024-03-01'),
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-1004',
        description: 'Industrial Valve Body',
        status: PartStatus.IN_PRODUCTION,
        priority: 4,
        customer: 'Caterpillar',
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-1005',
        description: 'Defense Connector Shell',
        status: PartStatus.IN_PRODUCTION,
        priority: 5,
        customer: 'Lockheed Martin',
        dueDate: new Date('2024-02-28'),
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-1006',
        description: 'Hydraulic Cylinder Cap',
        status: PartStatus.IN_PRODUCTION,
        priority: 6,
        customer: 'John Deere',
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-1007',
        description: 'Semiconductor Chuck Plate',
        status: PartStatus.IN_PRODUCTION,
        priority: 7,
        customer: 'Applied Materials',
        dueDate: new Date('2024-03-15'),
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-1008',
        description: 'Turbine Blade Root',
        status: PartStatus.IN_PRODUCTION,
        priority: 8,
        customer: 'GE Aviation',
        dueDate: new Date('2024-02-25'),
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-2001',
        description: 'Prototype Actuator Housing',
        status: PartStatus.IN_PROCESS_DEVELOPMENT,
        priority: 100,
        customer: 'SpaceX',
        notes: 'First article pending approval',
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-2002',
        description: 'New Bearing Retainer Design',
        status: PartStatus.IN_PROCESS_DEVELOPMENT,
        priority: 101,
        customer: 'Tesla',
        notes: 'Tolerance study in progress',
      },
    }),
    prisma.part.create({
      data: {
        partNumber: 'PN-3001',
        description: 'Legacy Pump Housing (EOL)',
        status: PartStatus.ON_HOLD,
        priority: 200,
        customer: 'Honeywell',
        notes: 'On hold pending customer PO',
      },
    }),
  ])
  console.log(`Created ${parts.length} parts`)

  // Assign machine compatibility to parts
  // PN-1001: Okuma cells
  await Promise.all(
    machines.slice(0, 8).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[0].id, machineId: m.id },
      })
    )
  )

  // PN-1002: Mill/Turn
  await Promise.all(
    machines.slice(8, 14).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[1].id, machineId: m.id },
      })
    )
  )

  // PN-1003: Vertical Mills
  await Promise.all(
    machines.slice(14, 22).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[2].id, machineId: m.id },
      })
    )
  )

  // PN-1004: Horizontal Mills
  await Promise.all(
    machines.slice(22, 26).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[3].id, machineId: m.id },
      })
    )
  )

  // PN-1005: Swiss Lathes
  await Promise.all(
    machines.slice(26, 30).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[4].id, machineId: m.id },
      })
    )
  )

  // PN-1006, 1007, 1008: Multiple machine types
  await Promise.all(
    [...machines.slice(0, 4), ...machines.slice(14, 18)].map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[5].id, machineId: m.id },
      })
    )
  )
  await Promise.all(
    machines.slice(8, 14).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[6].id, machineId: m.id },
      })
    )
  )
  await Promise.all(
    [...machines.slice(8, 14), ...machines.slice(22, 26)].map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[7].id, machineId: m.id },
      })
    )
  )

  // Prove-out parts: limited machines
  await Promise.all(
    machines.slice(8, 11).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[8].id, machineId: m.id },
      })
    )
  )
  await Promise.all(
    machines.slice(14, 17).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[9].id, machineId: m.id },
      })
    )
  )

  // On-hold part
  await Promise.all(
    machines.slice(22, 26).map((m) =>
      prisma.partMachine.create({
        data: { partId: parts[10].id, machineId: m.id },
      })
    )
  )

  // ============================================================================
  // SYSTEM SETTINGS
  // ============================================================================
  console.log('Creating system settings...')
  await prisma.systemSetting.createMany({
    data: [
      { key: 'timezone', value: JSON.stringify('America/Los_Angeles') },
      { key: 'weekStartDay', value: JSON.stringify(1) }, // Monday
      { key: 'retentionYears', value: JSON.stringify(2) },
      { key: 'maxMachinesPerOperator', value: JSON.stringify(3) },
      { key: 'maxMachinesForProveOut', value: JSON.stringify(1) },
      { key: 'smsEnabled', value: JSON.stringify(false) },
      { key: 'emailNotificationsEnabled', value: JSON.stringify(false) },
    ],
  })

  console.log('Seed completed successfully!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
