import { z } from "zod";

export const DeviceTypeSchema = z.enum(["mobile", "tablet", "desktop"]);
export type DeviceType = z.infer<typeof DeviceTypeSchema>;

export const RoomCodeSchema = z
  .string()
  .regex(/^\d{6}$/, "Room code must be 6 digits");

const HexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Invalid color hex");

const DisplayNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(36);

const LabelSchema = z.string().trim().min(1).max(32);

const PeerIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{8,48}$/, "Invalid peer id");

const IceCandidateSchema = z
  .object({
    candidate: z.string().max(2048),
    sdpMid: z.string().max(64).nullable().optional(),
    sdpMLineIndex: z.number().int().min(0).max(64).nullable().optional(),
    usernameFragment: z.string().max(256).nullable().optional(),
  })
  .strict();

const SignalPayloadSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("offer"),
      sdp: z.string().min(1).max(65536),
    })
    .strict(),
  z
    .object({
      kind: z.literal("answer"),
      sdp: z.string().min(1).max(65536),
    })
    .strict(),
  z
    .object({
      kind: z.literal("ice-candidate"),
      candidate: IceCandidateSchema,
    })
    .strict(),
]);

const RelayPayloadSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("ecdh-pub"),
      jwk: z.string().min(2).max(2048),
    })
    .strict(),
  z
    .object({
      kind: z.literal("enc-control"),
      iv: z.string().min(8).max(64),
      data: z.string().min(4).max(96_000),
    })
    .strict(),
  z
    .object({
      kind: z.literal("enc-chunk"),
      transferId: z.string().min(1).max(64),
      seq: z.number().int().min(0),
      iv: z.string().min(8).max(64),
      data: z.string().min(4).max(160_000),
    })
    .strict(),
  z
    .object({
      kind: z.literal("relay-ack"),
      transferId: z.string().min(1).max(64),
      seq: z.number().int().min(0),
    })
    .strict(),
]);

const PublicIpv4Schema = z
  .string()
  .regex(/^(\d{1,3}\.){3}\d{1,3}$/, "Invalid IPv4");

export const ClientMessageSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("hello"),
      clientId: PeerIdSchema.optional(),
      displayName: DisplayNameSchema,
      avatarColor: HexColorSchema,
      deviceType: DeviceTypeSchema,
      osName: LabelSchema,
      browserName: LabelSchema,
      roomCode: RoomCodeSchema.optional(),
      publicIpv4: PublicIpv4Schema.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("update-network"),
      publicIpv4: PublicIpv4Schema,
    })
    .strict(),
  z
    .object({
      type: z.literal("update-profile"),
      displayName: DisplayNameSchema,
      avatarColor: HexColorSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("create-room"),
    })
    .strict(),
  z
    .object({
      type: z.literal("join-room"),
      roomCode: RoomCodeSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("leave-room"),
    })
    .strict(),
  z
    .object({
      type: z.literal("signal"),
      to: PeerIdSchema,
      payload: SignalPayloadSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("relay"),
      to: PeerIdSchema,
      payload: RelayPayloadSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("ping"),
    })
    .strict(),
]);

export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type SignalPayload = z.infer<typeof SignalPayloadSchema>;
export type RelayPayload = z.infer<typeof RelayPayloadSchema>;

export interface PublicPeerInfo {
  id: string;
  displayName: string;
  avatarColor: string;
  deviceType: DeviceType;
  osName: string;
  browserName: string;
  via: "nearby" | "room";
}

export type ServerMessage =
  | {
      type: "welcome";
      peerId: string;
      roomCode: string | null;
      peers: PublicPeerInfo[];
    }
  | {
      type: "peers-sync";
      roomCode: string | null;
      peers: PublicPeerInfo[];
    }
  | {
      type: "peer-joined";
      peer: PublicPeerInfo;
    }
  | {
      type: "peer-updated";
      peer: PublicPeerInfo;
    }
  | {
      type: "peer-left";
      peerId: string;
    }
  | {
      type: "room-joined";
      roomCode: string;
      peers: PublicPeerInfo[];
    }
  | {
      type: "room-left";
      peers: PublicPeerInfo[];
    }
  | {
      type: "signal";
      from: string;
      payload: SignalPayload;
    }
  | {
      type: "relay";
      from: string;
      payload: RelayPayload;
    }
  | {
      type: "pong";
    }
  | {
      type: "error";
      code: string;
      message: string;
    };
