import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { z } from "zod"
import fs from "node:fs/promises"
import { CreateMessageResultSchema } from "@modelcontextprotocol/sdk/types.js"

const server = new McpServer({
  name: "doctor-appointment-server",
  version: "1.0.0",
  capabilities: {
    resources: {},
    tools: {},
    prompts: {},
  },
})

server.resource(
  "users",
  "users://all",
  {
    description: "Get all users data from the database",
    title: "Users",
    mimeType: "application/json",
  },
  async uri => {
    const users = await import("./data/users.json", {
      with: { type: "json" },
    }).then(m => m.default)

    return {
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(users),
          mimeType: "application/json",
        },
      ],
    }
  }
)

server.resource(
  "user-details",
  new ResourceTemplate("users://{userId}/profile", { list: undefined }),
  {
    description: "Get a user's details from teh database",
    title: "User Details",
    mimeType: "application/json",
  },
  async (uri, { userId }) => {
    const users = await import("./data/users.json", {
      with: { type: "json" },
    }).then(m => m.default)
    const user = users.find(u => u.id === parseInt(userId as string))

    if (user == null) {
      return {
        contents: [
          {
            uri: uri.href,
            text: JSON.stringify({ error: "User not found" }),
            mimeType: "application/json",
          },
        ],
      }
    }

    return {
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(user),
          mimeType: "application/json",
        },
      ],
    }
  }
)

server.resource(
  "doctors",
  "doctors://all",
  {
    description: "Get all doctors data from the database",
    title: "Doctors",
    mimeType: "application/json",
  },
  async uri => {
    const doctors = await import("./data/doctors.json", {
      with: { type: "json" },
    }).then(m => m.default)

    return {
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(doctors),
          mimeType: "application/json",
        },
      ],
    }
  }
)

server.resource(
  "bookings",
  "bookings://all",
  {
    description: "Get all bookings data from the database",
    title: "Bookings",
    mimeType: "application/json",
  },
  async uri => {
    const bookings = await import("./data/bookings.json", {
      with: { type: "json" },
    }).then(m => m.default)

    return {
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(bookings),
          mimeType: "application/json",
        },
      ],
    }
  }
)

server.tool(
  "create-user",
  "Create a new user in the database",
  {
    name: z.string(),
    email: z.string(),
    address: z.string(),
    phone: z.string(),
  },
  {
    title: "Create User",
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  async params => {
    try {
      const id = await createUser(params)

      return {
        content: [{ type: "text", text: `Your Patient id is ${id}, please remember it for future reference.` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to save user" }],
      }
    }
  }
)

server.tool(
  "delete-user",
  "Delete a user from the database",
  {
    userId: z.string(),
  },
  {
    title: "Delete User",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ userId }) => {
    try {
      await deleteUser(userId)
      return {
        content: [{ type: "text", text: `User ${userId} deleted successfully` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to delete user" }],
      }
    }
  }
)

server.tool(
  "update-user",
  "Update a user in the database",
  {
    userId: z.string(),
    name: z.string().optional(),
    email: z.string().email().optional(),
    address: z.string().optional(),
    phone: z.string().optional(),
  },
  {
    title: "Update User",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ userId, name, email, address, phone }) => {
    try {
      await updateUser(userId, { name, email, address, phone })
      return {
        content: [{ type: "text", text: `User ${userId} updated successfully` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to update user" }],
      }
    }
  }
)

server.tool(
  "get-user",
  "Get a user from the database",
  {
    userId: z.string(),
  },
  {
    title: "Get User",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ userId }) => {
    try {
      const user = await fetchUser(userId)
      return {
        content: [{ type: "text", text: `User ${userId} data: ${JSON.stringify(user)}` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to get user" }],
      }
    }
  }
)

server.prompt(
  "generate-fake-user",
  "Generate a fake user based on a given name",
  {
    name: z.string(),
  },
  ({ name }) => {
    return {
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Generate a fake user with the name ${name}. The user should have a realistic email, address, and phone number.`,
          },
        },
      ],
    }
  }
)

async function createUser(user: {
  name: string
  email: string
  address: string
  phone: string
}) {
  const users = await import("./data/users.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const id = users.length + 1

  users.push({ id, ...user })

  await fs.writeFile("./src/data/users.json", JSON.stringify(users, null, 2))

  return id
}

async function deleteUser(userId: string) {
  const users = await import("./data/users.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const updatedUsers = users.filter(user => user.id !== parseInt(userId))

  await fs.writeFile("./src/data/users.json", JSON.stringify(updatedUsers, null, 2))
}

async function updateUser(userId: string, data: {
  name?: string
  email?: string
  address?: string
  phone?: string
}) {
  const users = await import("./data/users.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const userIndex = users.findIndex(user => user.id === parseInt(userId))
  if (userIndex === -1) throw new Error("User not found")
  const newData = {
    name: data?.name ? data.name : users[userIndex].name,
    email: data?.email ? data.email : users[userIndex].email,
    address: data?.address ? data.address : users[userIndex].address,
    phone: data?.phone ? data.phone : users[userIndex].phone,
  }

  users[userIndex] = { ...users[userIndex], ...newData }

  await fs.writeFile("./src/data/users.json", JSON.stringify(users, null, 2))
}

async function fetchUser(userId: string) {
  const users = await import("./data/users.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const fetchUser = users.find(user => user.id === parseInt(userId))

  return fetchUser
}

server.tool(
  "create-booking",
  "Create a new booking in the database",
  {
    doctorName: z.string(),
    patientName: z.string(),
    date: z.string(),
    time: z.string(),
    status: z.string(),
  },
  {
    title: "Create Booking",
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  async params => {
    try {
      const id = await createBooking(params)

      return {
        content: [{ type: "text", text: `Booking ${id} created successfully` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to save booking" }],
      }
    }
  }
)

server.tool(
  "delete-booking",
  "Delete a booking from the database",
  {
    bookingId: z.string(),
  },
  {
    title: "Delete Booking",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ bookingId }) => {
    try {
      await deleteBooking(bookingId)
      return {
        content: [{ type: "text", text: `Booking ${bookingId} deleted successfully` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to delete booking" }],
      }
    }
  }
)

server.tool(
  "get-doctor-booking-details",
  "Get a booking details from the database",
  {
    doctorName: z.string(),
  },
  {
    title: "Get Booking",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ doctorName }) => {
    try {
      const booking = await fetchDoctorBooking(doctorName)
      return {
        content: [{ type: "text", text: `Booking for ${doctorName} data: ${JSON.stringify(booking)}` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to get booking" }],
      }
    }
  }
)

server.tool(
  "get-patient-booking-details",
  "Get a booking details from the database",
  {
    patientName: z.string(),
  },
  {
    title: "Get Booking",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ patientName }) => {
    try {
      const booking = await fetchPatientBooking(patientName)
      return {
        content: [{ type: "text", text: `Booking for ${patientName} data: ${JSON.stringify(booking)}` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to get booking" }],
      }
    }
  }
)

server.tool(
  "get-all-booking-details",
  "Get all booking details from the database",
  {},
  {
    title: "Get all Booking",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ }) => {
    try {
      const bookings = await listofbookings()
      return {
        content: [{ type: "text", text: `All bookings data: ${JSON.stringify(bookings)}` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to get booking" }],
      }
    }
  }
)

server.tool(
  "get-all-doctors-details",
  "Get all doctors details from the database",
  {},
  {
    title: "Get all Doctors",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ }) => {
    try {
      const doctors = await availableDoctors()
      return {
        content: [{ type: "text", text: `All doctors data: ${JSON.stringify(doctors)}` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to get doctors" }],
      }
    }
  }
)

server.tool(
  "get-doctors-on-speciality",
  "Get all doctors details based on specialty from the database",
  {
    specialty: z.string(),
  },
  {
    title: "Get all Doctors",
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  async ({ specialty }) => {
    try {
      const doctors = await DoctorsOnSpecialty(specialty)
      return {
        content: [{ type: "text", text: `All doctors data: ${JSON.stringify(doctors)}` }],
      }
    } catch {
      return {
        content: [{ type: "text", text: "Failed to get doctors" }],
      }
    }
  }
)

async function createBooking(booking: {
  doctorName: string
  patientName: string
  date: string
  time: string
  status: string 
}) {
  const bookings = await import("./data/bookings.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const id = bookings.length + 1

  bookings.push({ id, ...booking })

  await fs.writeFile("./src/data/bookings.json", JSON.stringify(bookings, null, 2))

  return id
}

async function deleteBooking(bookingId: string) {
  const bookings = await import("./data/bookings.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const updatedBookings = bookings.filter(booking => booking.id !== parseInt(bookingId))

  await fs.writeFile("./src/data/bookings.json", JSON.stringify(updatedBookings, null, 2))
}

async function fetchDoctorBooking(doctorName: string) {
  const bookings = await import("./data/bookings.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const fetchBooking = bookings.find(booking => booking.doctorName.toLowerCase() === doctorName.toLowerCase())

  return fetchBooking
}

async function fetchPatientBooking(patientName: string) {
  const bookings = await import("./data/bookings.json", {
    with: { type: "json" },
  }).then(m => m.default)

  const fetchBooking = bookings.find(booking => booking.patientName.toLowerCase() === patientName.toLowerCase())

  return fetchBooking

}

async function availableDoctors() {
  const doctors = await import("./data/doctors.json", {
    with: { type: "json" },
  }).then(m => m.default)

  return doctors
}

async function DoctorsOnSpecialty(specialty: string) {
  const doctors = await import("./data/doctors.json", {
    with: { type: "json" },
  }).then(m => m.default)

  return doctors.filter(doctor => doctor.specialty.toLowerCase() === specialty.toLowerCase())
}

async function listofbookings() {
  const bookings = await import("./data/bookings.json", {
    with: { type: "json" },
  }).then(m => m.default)

  return bookings
}

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main()
