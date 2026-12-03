const test = require("node:test")
const assert = require("node:assert/strict")
const bcrypt = require("bcrypt")
const User = require("../models/user.model")
const seedAdmin = require("../seed/admin.seed")

test("admin seeding reports when it creates the account", async () => {
  const originals = {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    findOne: User.findOne,
    findOrCreate: User.findOrCreate,
    hash: bcrypt.hash,
    compare: bcrypt.compare,
  }
  const createdUser = {
    role: "admin",
    email_verified: true,
    password_hash: "hashed-password",
    async update(values) {
      Object.assign(this, values)
      return this
    },
  }

  process.env.ADMIN_EMAIL = "admin@example.com"
  process.env.ADMIN_PASSWORD = "a-secure-password"
  User.findOne = async () => null
  User.findOrCreate = async () => [createdUser, true]
  bcrypt.hash = async () => "hashed-password"
  bcrypt.compare = async () => true

  try {
    assert.equal(await seedAdmin(), "created")
  } finally {
    if (originals.email === undefined) delete process.env.ADMIN_EMAIL
    else process.env.ADMIN_EMAIL = originals.email
    if (originals.password === undefined) delete process.env.ADMIN_PASSWORD
    else process.env.ADMIN_PASSWORD = originals.password
    User.findOne = originals.findOne
    User.findOrCreate = originals.findOrCreate
    bcrypt.hash = originals.hash
    bcrypt.compare = originals.compare
  }
})

test("admin seeding reports when the account already exists", async () => {
  const originals = {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    findOne: User.findOne,
    hash: bcrypt.hash,
    compare: bcrypt.compare,
  }
  User.findOne = async () => ({
    role: "admin",
    email_verified: true,
    password_hash: "hashed-password",
  })
  bcrypt.hash = async () => "hashed-password"
  bcrypt.compare = async () => true
  process.env.ADMIN_EMAIL = "admin@example.com"
  process.env.ADMIN_PASSWORD = "a-secure-password"

  try {
    assert.equal(await seedAdmin(), "existing")
  } finally {
    if (originals.email === undefined) delete process.env.ADMIN_EMAIL
    else process.env.ADMIN_EMAIL = originals.email
    if (originals.password === undefined) delete process.env.ADMIN_PASSWORD
    else process.env.ADMIN_PASSWORD = originals.password
    User.findOne = originals.findOne
    bcrypt.hash = originals.hash
    bcrypt.compare = originals.compare
  }
})
