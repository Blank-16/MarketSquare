package com.marketplace.auth.entity;

import com.marketplace.auth.security.StaffPermission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Locale;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

@Entity
@Table(name = "users")
public class User implements UserDetails {

  @Id @GeneratedValue private UUID id;

  @Column(nullable = false, unique = true)
  private String email;

  @Column(name = "password_hash", nullable = false)
  private String passwordHash;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private Role role;

  @Enumerated(EnumType.STRING)
  @Column(name = "account_status", nullable = false, length = 24)
  private AccountStatus accountStatus;

  @Column(name = "auth_version", nullable = false)
  private long authVersion;

  @CreationTimestamp
  @Column(name = "created_at", updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at")
  private Instant updatedAt;

  protected User() {
    // JPA
  }

  public User(String email, String passwordHash, Role role) {
    this.email = email.trim().toLowerCase(Locale.ROOT);
    this.passwordHash = passwordHash;
    this.role = role;
    this.accountStatus = AccountStatus.ACTIVE;
    this.authVersion = 0;
  }

  public UUID getId() {
    return id;
  }

  public Role getRole() {
    return role;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public AccountStatus getAccountStatus() {
    return accountStatus;
  }

  public long getAuthVersion() {
    return authVersion;
  }

  public void disable() {
    accountStatus = AccountStatus.DISABLED;
    authVersion++;
  }

  public void reactivate() {
    accountStatus = AccountStatus.ACTIVE;
  }

  public void changePassword(String encodedPassword) {
    this.passwordHash = encodedPassword;
    authVersion++;
  }

  @Override
  public String getUsername() {
    return email;
  }

  @Override
  public String getPassword() {
    return passwordHash;
  }

  @Override
  public Collection<? extends GrantedAuthority> getAuthorities() {
    Collection<GrantedAuthority> authorities = new ArrayList<>();
    authorities.add(new SimpleGrantedAuthority("ROLE_" + role.name()));
    role.permissions().stream()
        .map(StaffPermission::authority)
        .map(SimpleGrantedAuthority::new)
        .forEach(authorities::add);
    return authorities;
  }

  @Override
  public boolean isAccountNonExpired() {
    return true;
  }

  @Override
  public boolean isAccountNonLocked() {
    return true;
  }

  @Override
  public boolean isCredentialsNonExpired() {
    return true;
  }

  @Override
  public boolean isEnabled() {
    return accountStatus == AccountStatus.ACTIVE;
  }
}
