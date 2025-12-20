package net.redone.tp3.config;

import net.redone.tp3.entity.Course;
import net.redone.tp3.repository.CourseRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;

@Component
public class CourseSeeder {

    private final CourseRepository courseRepository;

    public CourseSeeder(CourseRepository courseRepository) {
        this.courseRepository = courseRepository;
    }

    @PostConstruct
    public void seed() {
        if (courseRepository.count() > 0) {
            return;
        }
        courseRepository.save(new Course("Security Foundations", "Core security principles and threats."));
        courseRepository.save(new Course("Cloud Architecture", "Intro to microservices and deployment."));
    }
}

