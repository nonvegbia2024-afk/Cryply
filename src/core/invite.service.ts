import { PermissionsBitField } from "discord.js";
import { config } from "../config.js";

const MEMBER_PERMISSIONS = new PermissionsBitField([
  PermissionsBitField.Flags.ViewChannel,
  PermissionsBitField.Flags.SendMessages,
  PermissionsBitField.Flags.EmbedLinks,
  PermissionsBitField.Flags.AttachFiles,
  PermissionsBitField.Flags.ReadMessageHistory,
  PermissionsBitField.Flags.UseExternalEmojis,
]);

const ADMIN_PERMISSIONS = new PermissionsBitField(
  MEMBER_PERMISSIONS.bitfield | PermissionsBitField.Flags.ManageGuild,
);

/** OAuth2 invite URL plus the human-readable permission summary. */
export function buildInviteUrl(admin = false): {
  url: string;
  permissions: string;
} {
  const permissions = admin ? ADMIN_PERMISSIONS : MEMBER_PERMISSIONS;
  return {
    url:
      `https://discord.com/api/oauth2/authorize?client_id=${config.discord.clientId}` +
      `&permissions=${permissions.bitfield}&scope=bot%20applications.commands`,
    permissions: admin
      ? "Manage server, plus everything needed for messages"
      : "Send messages, embeds, and files",
  };
}
