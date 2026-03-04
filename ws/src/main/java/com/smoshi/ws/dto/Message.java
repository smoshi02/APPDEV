package com.smoshi.ws.dto;

/**
 * Unified message DTO for all WebSocket event types.
 *
 * type values:
 *   JOIN    – user joined the channel
 *   LEAVE   – user left the channel
 *   CHAT    – plain text message
 *   IMAGE   – fully assembled image (data URL in mediaUrl)
 *   VIDEO   – fully assembled video (data URL in mediaUrl)
 *   FILE    – document/PDF/Word/etc. (data URL in mediaUrl)
 *   CHUNK   – one slice of a large file being transferred in pieces
 *   EDIT    – sender wants to update a previously sent message
 *   DELETE  – sender wants to remove a previously sent message
 */
public class Message {

    // ── Core fields ──────────────────────────────────────────────────────────
    private String content;
    private String sender;
    private String senderAvatar;

    /** See type values above. */
    private String type;

    /** Server-stamped send time (HH:mm, 24-hour). */
    private String timestamp;

    // ── Media / file fields (IMAGE, VIDEO, FILE, reassembled CHUNK) ──────────
    /** Fully assembled data URL (base64). Populated after chunk reassembly. */
    private String mediaUrl;

    /** "image" | "video" | "file" — distinguishes reassembly target. */
    private String mediaType;

    /** Original filename, e.g. "report.pdf". */
    private String fileName;

    /** Human-readable size string, e.g. "1.4 MB". */
    private String fileSize;

    // ── Chunk fields (type = CHUNK only) ─────────────────────────────────────
    /** Shared identifier for all chunks belonging to the same file. */
    private String  chunkId;

    /** 0-based position of this chunk. */
    private Integer chunkIndex;

    /** Total number of chunks for this file. */
    private Integer chunkTotal;

    /** The base64 slice for this chunk. */
    private String  data;

    // ── Edit / Delete fields (type = EDIT | DELETE only) ─────────────────────
    /**
     * Client-side message identifier used to target a specific message
     * for edit or delete.  The server echoes it back so every subscriber
     * knows which message to update.
     */
    private String msgId;

    // ── Constructors ─────────────────────────────────────────────────────────
    public Message() {}

    // ── Getters & Setters ────────────────────────────────────────────────────
    public String  getContent()                         { return content; }
    public void    setContent(String content)           { this.content = content; }

    public String  getSender()                          { return sender; }
    public void    setSender(String sender)             { this.sender = sender; }

    public String  getSenderAvatar()                    { return senderAvatar; }
    public void    setSenderAvatar(String senderAvatar) { this.senderAvatar = senderAvatar; }

    public String  getType()                            { return type; }
    public void    setType(String type)                 { this.type = type; }

    public String  getTimestamp()                       { return timestamp; }
    public void    setTimestamp(String timestamp)       { this.timestamp = timestamp; }

    public String  getMediaUrl()                        { return mediaUrl; }
    public void    setMediaUrl(String mediaUrl)         { this.mediaUrl = mediaUrl; }

    public String  getMediaType()                       { return mediaType; }
    public void    setMediaType(String mediaType)       { this.mediaType = mediaType; }

    public String  getFileName()                        { return fileName; }
    public void    setFileName(String fileName)         { this.fileName = fileName; }

    public String  getFileSize()                        { return fileSize; }
    public void    setFileSize(String fileSize)         { this.fileSize = fileSize; }

    public String  getChunkId()                         { return chunkId; }
    public void    setChunkId(String chunkId)           { this.chunkId = chunkId; }

    public Integer getChunkIndex()                      { return chunkIndex; }
    public void    setChunkIndex(Integer chunkIndex)    { this.chunkIndex = chunkIndex; }

    public Integer getChunkTotal()                      { return chunkTotal; }
    public void    setChunkTotal(Integer chunkTotal)    { this.chunkTotal = chunkTotal; }

    public String  getData()                            { return data; }
    public void    setData(String data)                 { this.data = data; }

    public String  getMsgId()                           { return msgId; }
    public void    setMsgId(String msgId)               { this.msgId = msgId; }
}