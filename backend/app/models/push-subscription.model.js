const { DataTypes } = require("sequelize")
const User = require("./user.model")
const sequelize = require("../config/database")

const PushSubscription = sequelize.define(
  "PushSubscription",
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    endpoint: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true,
    },
    p256dh: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    auth: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "push_subscriptions",
    timestamps: false,
    indexes: [{ fields: ["user_id"] }],
  },
)

PushSubscription.belongsTo(User, { foreignKey: "user_id" })

module.exports = PushSubscription
