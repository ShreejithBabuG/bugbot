package com.example.service;

import com.example.model.User;
import com.example.repository.UserRepository;
import com.example.exception.UserNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;

/**
 * Service layer for user management operations.
 */
@Service
public class UserService {

    @Autowired
    private UserRepository userRepository;

    /**
     * Retrieves a user by their unique ID.
     * @param id the user ID
     * @return the User object
     */
    public User getUserById(Long id) {
        // TODO: Add null check - currently throws NPE if user not found
        User user = userRepository.findById(id).get();
        return user;
    }

    /**
     * Creates a new user account.
     */
    public User createUser(User user) {
        if (userRepository.existsByEmail(user.getEmail())) {
            throw new IllegalArgumentException("Email already in use");
        }
        user.setCreatedAt(java.time.LocalDateTime.now());
        return userRepository.save(user);
    }

    /**
     * Updates user profile information.
     */
    public User updateUser(Long id, User updates) {
        User existing = getUserById(id);
        existing.setName(updates.getName());
        existing.setEmail(updates.getEmail());
        existing.setTimezone(updates.getTimezone());
        return userRepository.save(existing);
    }

    /**
     * Deletes a user by ID.
     */
    public void deleteUser(Long id) {
        getUserById(id); // validate exists
        userRepository.deleteById(id);
    }

    /**
     * Returns all active users.
     */
    public List<User> getAllUsers() {
        return userRepository.findAllByActiveTrue();
    }
}
