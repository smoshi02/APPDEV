package com.smoshi.ws.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false, length = 50)
    @NotBlank
    @Size(min = 3, max = 50)
    private String username;

    @Column(nullable = false)
    @NotBlank
    private String password;

    @Column(columnDefinition = "TEXT")
    private String avatar;

    public User() {}

    public User(String username, String password, String avatar) {
        this.username = username;
        this.password = password;
        this.avatar   = avatar;
    }

    public Long   getId()                        { return id; }
    public void   setId(Long id)                 { this.id = id; }

    public String getUsername()                  { return username; }
    public void   setUsername(String username)   { this.username = username; }

    public String getPassword()                  { return password; }
    public void   setPassword(String password)   { this.password = password; }

    public String getAvatar()                    { return avatar; }
    public void   setAvatar(String avatar)       { this.avatar = avatar; }
}