"""
Error Tracking System for Rolsa Technologies

This module provides comprehensive error tracking, including error categorization,
notification mechanisms, and integration with the logging system.
"""
import traceback
import sys
import time
from typing import Dict, Any, Optional, List, Tuple
from datetime import datetime
from enum import Enum
import json
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

# Import our logging system
from .logger import app_logger, performance_logger

class ErrorSeverity(str, Enum):
    """Error severity levels for categorizing issues"""
    CRITICAL = "critical"    # System crash, data corruption
    HIGH = "high"           # Major functionality broken
    MEDIUM = "medium"       # Feature partially broken but usable
    LOW = "low"            # Minor issues, UI glitches
    INFO = "info"          # Informational, not actual errors

class ErrorCategory(str, Enum):
    """Categories for different types of errors"""
    DATABASE = "database"   # Database connection, query errors
    VALIDATION = "validation"  # Data validation errors
    AUTHENTICATION = "authentication"  # Auth related errors
    AUTHORIZATION = "authorization"  # Permission related errors
    API = "api"            # API errors, bad requests
    SYSTEM = "system"      # OS, file system, memory errors
    INTEGRATION = "integration"  # Errors with external services
    BUSINESS_LOGIC = "business_logic"  # Application logic errors
    UI = "ui"              # Frontend errors
    UNKNOWN = "unknown"    # Uncategorized errors

class ErrorDetail:
    """Detailed information about an error"""
    
    def __init__(
        self,
        message: str,
        category: ErrorCategory = ErrorCategory.UNKNOWN,
        severity: ErrorSeverity = ErrorSeverity.MEDIUM,
        exception: Optional[Exception] = None,
        user_id: Optional[str] = None,
        context: Optional[Dict[str, Any]] = None
    ):
        self.id = int(time.time() * 1000)  # Timestamp-based ID
        self.timestamp = datetime.now().isoformat()
        self.message = message
        self.category = category
        self.severity = severity
        self.exception = exception
        self.user_id = user_id
        self.context = context or {}
        
        if exception:
            self.stacktrace = ''.join(traceback.format_exception(
                type(exception), exception, exception.__traceback__))
        else:
            self.stacktrace = ''.join(traceback.format_stack())
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert error details to a dictionary for logging/serialization"""
        result = {
            'id': self.id,
            'timestamp': self.timestamp,
            'message': self.message,
            'category': self.category.value,
            'severity': self.severity.value,
            'stacktrace': self.stacktrace
        }
        
        if self.user_id:
            result['user_id'] = self.user_id
            
        if self.context:
            result['context'] = self.context
            
        return result
    
    def __str__(self) -> str:
        """String representation for logging"""
        return f"Error {self.id}: [{self.severity.value}] {self.category.value} - {self.message}"

class ErrorTracker:
    """Central error tracking system"""
    
    def __init__(
        self,
        notify_critical: bool = True,
        notify_high: bool = False,
        error_threshold: int = 5,  # Number of errors before notification
        time_window: int = 300     # Time window in seconds (5 minutes)
    ):
        """
        Initialize the error tracker
        
        Args:
            notify_critical: Whether to notify on critical errors
            notify_high: Whether to notify on high severity errors
            error_threshold: Number of errors before triggering notification
            time_window: Time window in seconds for error threshold
        """
        self.errors: List[ErrorDetail] = []
        self.notify_critical = notify_critical
        self.notify_high = notify_high
        self.error_threshold = error_threshold
        self.time_window = time_window
        self.error_counts: Dict[str, int] = {}  # Category-based error counts
        self.last_notification_time = 0
    
    def track_error(self, error: ErrorDetail) -> None:
        """
        Track an error and handle notifications
        
        Args:
            error: ErrorDetail object with error information
        """
        self.errors.append(error)
        
        # Update category-based error counts
        category = error.category.value
        self.error_counts[category] = self.error_counts.get(category, 0) + 1
        
        # Log error based on severity
        error_dict = error.to_dict()
        if error.severity == ErrorSeverity.CRITICAL:
            app_logger.critical(error.message, extra=error_dict)
            if self.notify_critical:
                self._send_notification(error)
        elif error.severity == ErrorSeverity.HIGH:
            app_logger.error(error.message, extra=error_dict)
            if self.notify_high:
                self._send_notification(error)
        elif error.severity == ErrorSeverity.MEDIUM:
            app_logger.warning(error.message, extra=error_dict)
        else:  # LOW or INFO
            app_logger.info(error.message, extra=error_dict)
        
        # Check error thresholds
        self._check_error_threshold(category)
        
        # Cleanup old errors to prevent memory bloat
        self._cleanup_old_errors()
    
    def track_exception(
        self,
        exception: Exception,
        message: Optional[str] = None,
        category: ErrorCategory = ErrorCategory.UNKNOWN,
        severity: ErrorSeverity = ErrorSeverity.HIGH,
        user_id: Optional[str] = None,
        context: Optional[Dict[str, Any]] = None
    ) -> ErrorDetail:
        """
        Track an exception
        
        Args:
            exception: The exception to track
            message: Optional message (defaults to exception message)
            category: Error category
            severity: Error severity
            user_id: Optional user identifier
            context: Optional additional context
            
        Returns:
            ErrorDetail object that was created and tracked
        """
        if message is None:
            message = str(exception)
            
        error = ErrorDetail(
            message=message,
            category=category,
            severity=severity,
            exception=exception,
            user_id=user_id,
            context=context
        )
        
        self.track_error(error)
        return error
    
    def get_recent_errors(
        self,
        minutes: int = 60,
        category: Optional[ErrorCategory] = None,
        min_severity: Optional[ErrorSeverity] = None
    ) -> List[ErrorDetail]:
        """
        Get recent errors with optional filtering
        
        Args:
            minutes: Time window in minutes
            category: Optional category filter
            min_severity: Optional minimum severity filter
            
        Returns:
            List of matching ErrorDetail objects
        """
        now = datetime.now()
        cutoff = now.timestamp() - (minutes * 60)
        
        # Filter errors by time and optional criteria
        filtered_errors = []
        for error in self.errors:
            error_time = datetime.fromisoformat(error.timestamp).timestamp()
            if error_time < cutoff:
                continue
                
            if category and error.category != category:
                continue
                
            if min_severity:
                severity_values = list(ErrorSeverity)
                if severity_values.index(error.severity) > severity_values.index(min_severity):
                    continue
                    
            filtered_errors.append(error)
            
        return filtered_errors
    
    def get_error_summary(self) -> Dict[str, Any]:
        """
        Get a summary of errors by category and severity
        
        Returns:
            Dictionary with error statistics
        """
        summary = {
            'total': len(self.errors),
            'by_category': dict(self.error_counts),
            'by_severity': {sev.value: 0 for sev in ErrorSeverity},
            'recent_count': len(self.get_recent_errors(minutes=5))
        }
        
        # Count by severity
        for error in self.errors:
            summary['by_severity'][error.severity.value] += 1
            
        return summary
    
    def _send_notification(self, error: ErrorDetail) -> None:
        """
        Send notification for critical errors
        
        Args:
            error: The error that triggered notification
        """
        # Avoid notification flooding
        current_time = time.time()
        if current_time - self.last_notification_time < 60:  # 1 minute cooldown
            return
            
        self.last_notification_time = current_time
        
        # Log notification attempt
        app_logger.info(f"Sending error notification for {error.id}")
        
        # In a real system, this would send email or other notifications
        # For this implementation, we'll just log the notification
        notification_data = {
            'error_id': error.id,
            'timestamp': error.timestamp,
            'message': error.message,
            'category': error.category.value,
            'severity': error.severity.value,
        }
        
        app_logger.info(f"Error notification: {json.dumps(notification_data)}")
        
        # Example of email notification (commented out)
        """
        try:
            sender = "alerts@example.com"
            receivers = ["admin@example.com"]
            
            msg = MIMEMultipart()
            msg['Subject'] = f"Error Alert: {error.severity.value.upper()} - {error.message[:50]}"
            msg['From'] = sender
            msg['To'] = ", ".join(receivers)
            
            body = f"Error ID: {error.id}\n"
            body += f"Time: {error.timestamp}\n"
            body += f"Severity: {error.severity.value}\n"
            body += f"Category: {error.category.value}\n"
            body += f"Message: {error.message}\n\n"
            body += f"Stacktrace:\n{error.stacktrace}\n\n"
            
            if error.context:
                body += f"Context: {json.dumps(error.context, indent=2)}\n"
                
            msg.attach(MIMEText(body, 'plain'))
            
            # Connect to SMTP server and send email
            with smtplib.SMTP('smtp.example.com', 587) as server:
                server.starttls()
                server.login("username", "password")
                server.sendmail(sender, receivers, msg.as_string())
                
        except Exception as e:
            app_logger.error(f"Failed to send error notification: {str(e)}")
        """
    
    def _check_error_threshold(self, category: str) -> None:
        """
        Check if error threshold has been exceeded for a category
        
        Args:
            category: The error category to check
        """
        recent_count = len([e for e in self.errors 
                          if e.category.value == category 
                          and (time.time() - datetime.fromisoformat(e.timestamp).timestamp()) < self.time_window])
        
        if recent_count >= self.error_threshold:
            # Log threshold exceeded
            app_logger.warning(
                f"Error threshold exceeded for category {category}: {recent_count} errors in the last {self.time_window} seconds")
            
            # Reset count to prevent repeated notifications
            self.error_counts[category] = 0
    
    def _cleanup_old_errors(self, max_age_hours: int = 24) -> None:
        """
        Remove old errors to prevent memory bloat
        
        Args:
            max_age_hours: Maximum age in hours to keep errors
        """
        cutoff = time.time() - (max_age_hours * 3600)
        self.errors = [e for e in self.errors 
                     if datetime.fromisoformat(e.timestamp).timestamp() > cutoff]

# Create a default error tracker instance
error_tracker = ErrorTracker()

# Provide helper functions for easy access
def track_error(
    message: str,
    category: ErrorCategory = ErrorCategory.UNKNOWN,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    user_id: Optional[str] = None,
    context: Optional[Dict[str, Any]] = None
) -> ErrorDetail:
    """Track an error with the global error tracker"""
    error = ErrorDetail(
        message=message,
        category=category,
        severity=severity,
        user_id=user_id,
        context=context
    )
    error_tracker.track_error(error)
    return error

def track_exception(
    exception: Exception,
    message: Optional[str] = None,
    category: ErrorCategory = ErrorCategory.UNKNOWN,
    severity: ErrorSeverity = ErrorSeverity.HIGH,
    user_id: Optional[str] = None,
    context: Optional[Dict[str, Any]] = None
) -> ErrorDetail:
    """Track an exception with the global error tracker"""
    return error_tracker.track_exception(
        exception=exception,
        message=message,
        category=category,
        severity=severity,
        user_id=user_id,
        context=context
    )

# Global exception handler
def setup_global_exception_handler():
    """Set up a global unhandled exception handler"""
    def handle_exception(exc_type, exc_value, exc_traceback):
        # Skip KeyboardInterrupt so the program can be interrupted
        if issubclass(exc_type, KeyboardInterrupt):
            sys.__excepthook__(exc_type, exc_value, exc_traceback)
            return
            
        # Track the unhandled exception
        track_exception(
            exception=exc_value,
            message="Unhandled exception",
            category=ErrorCategory.SYSTEM,
            severity=ErrorSeverity.CRITICAL,
            context={
                "exc_type": exc_type.__name__
            }
        )
        
    # Install the exception handler
    sys.excepthook = handle_exception