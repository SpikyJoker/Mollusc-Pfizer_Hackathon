"""
Logging Service for Rolsa Technologies

This module provides a centralized logging system for tracking system performance,
database operations, and application errors with different log levels and outputs.
"""
import logging
import logging.handlers
import os
import json
import time
import traceback
from datetime import datetime
from typing import Dict, Any, Optional, Union
from pathlib import Path

# Create logs directory if it doesn't exist
LOGS_DIR = Path(__file__).parent.parent / 'logs'
LOGS_DIR.mkdir(exist_ok=True)

# Configure basic logging format
LOG_FORMAT = '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
DATE_FORMAT = '%Y-%m-%d %H:%M:%S'

class PerformanceLogger:
    """Logger for tracking system performance metrics"""
    
    def __init__(self, name: str = 'performance'):
        """
        Initialize the performance logger
        
        Args:
            name: Logger name
        """
        self.logger = logging.getLogger(f'rolsa.{name}')
        self.logger.setLevel(logging.DEBUG)
        
        # File handler for performance logs
        perf_handler = logging.handlers.TimedRotatingFileHandler(
            LOGS_DIR / 'performance.log',
            when='midnight',
            backupCount=30
        )
        perf_handler.setFormatter(logging.Formatter(LOG_FORMAT, DATE_FORMAT))
        self.logger.addHandler(perf_handler)
        
        # Performance metrics
        self.timers = {}
    
    def start_timer(self, task_name: str) -> None:
        """
        Start a timer for measuring operation duration
        
        Args:
            task_name: Identifier for the task being timed
        """
        self.timers[task_name] = time.time()
        
    def end_timer(self, task_name: str, extra_data: Optional[Dict[str, Any]] = None) -> float:
        """
        End a timer and log the duration
        
        Args:
            task_name: Identifier for the task being timed
            extra_data: Optional additional context data
            
        Returns:
            Duration in milliseconds
        """
        if task_name not in self.timers:
            self.logger.warning(f"Timer '{task_name}' was never started")
            return 0
        
        start_time = self.timers.pop(task_name)
        duration_ms = (time.time() - start_time) * 1000
        
        log_data = {
            'task': task_name,
            'duration_ms': round(duration_ms, 2)
        }
        
        if extra_data:
            log_data.update(extra_data)
            
        self.logger.info(f"Performance: {json.dumps(log_data)}")
        return duration_ms
    
    def log_db_operation(self, operation: str, table: str, duration_ms: float, 
                        record_count: Optional[int] = None, 
                        query_details: Optional[str] = None) -> None:
        """
        Log database operation performance
        
        Args:
            operation: Type of operation (select, insert, update, delete)
            table: Table name
            duration_ms: Duration in milliseconds
            record_count: Optional count of records affected
            query_details: Optional query details for debugging
        """
        log_data = {
            'operation': operation,
            'table': table,
            'duration_ms': round(duration_ms, 2)
        }
        
        if record_count is not None:
            log_data['record_count'] = record_count
            
        if query_details:
            log_data['query_details'] = query_details
            
        self.logger.info(f"DB Performance: {json.dumps(log_data)}")
    
    def log_api_request(self, method: str, endpoint: str, status_code: int, 
                       duration_ms: float, user_id: Optional[str] = None) -> None:
        """
        Log API request performance
        
        Args:
            method: HTTP method (GET, POST, PUT, DELETE)
            endpoint: API endpoint path
            status_code: HTTP status code
            duration_ms: Request duration in milliseconds
            user_id: Optional user identifier
        """
        log_data = {
            'method': method,
            'endpoint': endpoint,
            'status_code': status_code,
            'duration_ms': round(duration_ms, 2)
        }
        
        if user_id:
            log_data['user_id'] = user_id
            
        self.logger.info(f"API Performance: {json.dumps(log_data)}")
    
    def log_slow_operation(self, operation_type: str, duration_ms: float, 
                          threshold_ms: float, details: Dict[str, Any]) -> None:
        """
        Log operations that exceed performance thresholds
        
        Args:
            operation_type: Type of operation (db_query, api_call, etc)
            duration_ms: Duration in milliseconds
            threshold_ms: Threshold for "slow" operations
            details: Additional context about the operation
        """
        log_data = {
            'operation_type': operation_type,
            'duration_ms': round(duration_ms, 2),
            'threshold_ms': threshold_ms,
            'details': details
        }
        
        self.logger.warning(f"Slow Operation: {json.dumps(log_data)}")

class ApplicationLogger:
    """Logger for tracking application events and errors"""
    
    def __init__(self, name: str = 'application'):
        """
        Initialize the application logger
        
        Args:
            name: Logger name
        """
        self.logger = logging.getLogger(f'rolsa.{name}')
        self.logger.setLevel(logging.DEBUG)
        
        # Console handler
        console_handler = logging.StreamHandler()
        console_handler.setLevel(logging.INFO)
        console_handler.setFormatter(logging.Formatter(LOG_FORMAT, DATE_FORMAT))
        self.logger.addHandler(console_handler)
        
        # File handler for all logs
        file_handler = logging.handlers.RotatingFileHandler(
            LOGS_DIR / 'application.log',
            maxBytes=10 * 1024 * 1024,  # 10MB
            backupCount=10
        )
        file_handler.setFormatter(logging.Formatter(LOG_FORMAT, DATE_FORMAT))
        self.logger.addHandler(file_handler)
        
        # File handler for errors only
        error_handler = logging.handlers.RotatingFileHandler(
            LOGS_DIR / 'errors.log',
            maxBytes=10 * 1024 * 1024,  # 10MB
            backupCount=10
        )
        error_handler.setLevel(logging.ERROR)
        error_handler.setFormatter(logging.Formatter(LOG_FORMAT, DATE_FORMAT))
        self.logger.addHandler(error_handler)
    
    def info(self, message: str, extra: Optional[Dict[str, Any]] = None) -> None:
        """Log an info message"""
        self._log(logging.INFO, message, extra)
    
    def debug(self, message: str, extra: Optional[Dict[str, Any]] = None) -> None:
        """Log a debug message"""
        self._log(logging.DEBUG, message, extra)
    
    def warning(self, message: str, extra: Optional[Dict[str, Any]] = None) -> None:
        """Log a warning message"""
        self._log(logging.WARNING, message, extra)
    
    def error(self, message: str, exc_info: Optional[Exception] = None, 
             extra: Optional[Dict[str, Any]] = None) -> None:
        """Log an error message with optional exception info"""
        if exc_info:
            tb_str = ''.join(traceback.format_exception(type(exc_info), exc_info, exc_info.__traceback__))
            if extra is None:
                extra = {}
            extra['traceback'] = tb_str
        
        self._log(logging.ERROR, message, extra)
    
    def critical(self, message: str, exc_info: Optional[Exception] = None, 
                extra: Optional[Dict[str, Any]] = None) -> None:
        """Log a critical message with optional exception info"""
        if exc_info:
            tb_str = ''.join(traceback.format_exception(type(exc_info), exc_info, exc_info.__traceback__))
            if extra is None:
                extra = {}
            extra['traceback'] = tb_str
        
        self._log(logging.CRITICAL, message, extra)
    
    def _log(self, level: int, message: str, extra: Optional[Dict[str, Any]] = None) -> None:
        """Internal method to handle logging with extra context"""
        if extra:
            extra_json = json.dumps(extra)
            self.logger.log(level, f"{message} - Context: {extra_json}")
        else:
            self.logger.log(level, message)

# Create default instances that can be imported directly
performance_logger = PerformanceLogger()
app_logger = ApplicationLogger()

# Function to get custom named loggers if needed
def get_performance_logger(name: str) -> PerformanceLogger:
    """Get a performance logger with a custom name"""
    return PerformanceLogger(name)

def get_application_logger(name: str) -> ApplicationLogger:
    """Get an application logger with a custom name"""
    return ApplicationLogger(name)

# Setup log rotation and cleanup
def setup_log_rotation():
    """Configure log rotation policies to manage log file sizes"""
    import glob
    import os
    
    # Remove log files older than 90 days
    cutoff_days = 90
    cutoff_time = time.time() - (cutoff_days * 86400)
    
    for log_file in glob.glob(str(LOGS_DIR / "*.log.*")):
        if os.path.isfile(log_file) and os.path.getmtime(log_file) < cutoff_time:
            try:
                os.remove(log_file)
            except Exception as e:
                app_logger.error(f"Failed to remove old log file {log_file}: {str(e)}")

# Call this to ensure log rotation is set up
setup_log_rotation()