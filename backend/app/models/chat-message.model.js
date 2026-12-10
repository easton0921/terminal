const { DataTypes } = require("sequelize")
const User = require("./user.model")
const sequelize = require("../config/database")

const ChatMessage = sequelize.define(
  "ChatMessage",
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    sender_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    recipient_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    content: {
      type: DataTypes.STRING(4000),
      allowNull: false,
    },
    read_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "chat_messages",
    timestamps: false,
    indexes: [
      { fields: ["sender_id", "recipient_id", "created_at"] },
      { fields: ["recipient_id", "sender_id", "created_at"] },
      { fields: ["recipient_id", "read_at"] },
    ],
  },
)

ChatMessage.belongsTo(User, { as: "sender", foreignKey: "sender_id" })
ChatMessage.belongsTo(User, { as: "recipient", foreignKey: "recipient_id" })

module.exports = ChatMessage
