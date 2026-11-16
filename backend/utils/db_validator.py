"""
Database Validation Module for Rolsa Technologies

This module provides validation utilities for database operations to ensure data integrity,
perform schema validation, and capture validation errors.
"""
from typing import List, Dict, Any, Optional, Union, Tuple, Callable
from pydantic import BaseModel, ValidationError
from sqlmodel import Session, select
import logging
from datetime import datetime

# Setup logger for this module
logger = logging.getLogger(__name__)

class ValidationResult(BaseModel):
    """Result of a validation operation"""
    is_valid: bool
    errors: List[Dict[str, Any]] = []
    
    def __bool__(self):
        """Allow using the result in boolean contexts"""
        return self.is_valid

class DatabaseValidator:
    """Provides database validation utilities"""
    
    def __init__(self, session: Session):
        self.session = session
    
    def validate_foreign_key(self, model_class: Any, field_name: str, value: Any) -> ValidationResult:
        """
        Validate if a foreign key reference exists
        
        Args:
            model_class: The SQLModel class that contains the foreign key
            field_name: The field name in the model class
            value: The value to check
            
        Returns:
            ValidationResult with is_valid=True if reference exists
        """ 
        if value is None:
            return ValidationResult(is_valid=True)
            
        try:
            result = self.session.exec(select(model_class).where(getattr(model_class, field_name) == value)).first()
            is_valid = result is not None
            errors = [] if is_valid else [{"field": field_name, "error": f"Referenced {model_class.__name__} with {field_name}={value} does not exist"}]
            
            return ValidationResult(is_valid=is_valid, errors=errors)
        except Exception as e:
            logger.error(f"Error validating foreign key {field_name}: {str(e)}")
            return ValidationResult(is_valid=False, errors=[{"field": field_name, "error": f"Validation error: {str(e)}"}])
    
    def validate_unique_constraint(self, model_class: Any, field_name: str, value: Any, exclude_id: Optional[int] = None) -> ValidationResult:
        """
        Validate if a value would violate a unique constraint
        
        Args:
            model_class: The SQLModel class to check
            field_name: The field name in the model class
            value: The value to check
            exclude_id: Optional ID to exclude from the check (for updates)
            
        Returns:
            ValidationResult with is_valid=True if constraint is not violated
        """
        try:
            query = select(model_class).where(getattr(model_class, field_name) == value)
            if exclude_id is not None:
                # Exclude the current record for updates
                primary_key = model_class.__primary_key__
                query = query.where(getattr(model_class, primary_key) != exclude_id)
                
            result = self.session.exec(query).first()
            is_valid = result is None
            errors = [] if is_valid else [{"field": field_name, "error": f"Value '{value}' already exists"}]
            
            return ValidationResult(is_valid=is_valid, errors=errors)
        except Exception as e:
            logger.error(f"Error validating unique constraint for {field_name}: {str(e)}")
            return ValidationResult(is_valid=False, errors=[{"field": field_name, "error": f"Validation error: {str(e)}"}])
    
    def validate_enum_values(self, field_name: str, value: str, valid_values: List[str]) -> ValidationResult:
        """
        Validate if a value is in a list of valid enum values
        
        Args:
            field_name: The field name being validated
            value: The value to check
            valid_values: List of valid values
            
        Returns:
            ValidationResult with is_valid=True if value is valid
        """
        if value is None:
            return ValidationResult(is_valid=True)
            
        is_valid = value in valid_values
        errors = [] if is_valid else [{"field": field_name, "error": f"Value '{value}' is not valid. Must be one of: {', '.join(valid_values)}"}]
        
        return ValidationResult(is_valid=is_valid, errors=errors)
    
    def validate_date_range(self, field_name: str, date_value: datetime, 
                           min_date: Optional[datetime] = None, 
                           max_date: Optional[datetime] = None) -> ValidationResult:
        """
        Validate if a date is within a specified range
        
        Args:
            field_name: The field name being validated
            date_value: The date value to check
            min_date: Optional minimum date (inclusive)
            max_date: Optional maximum date (inclusive)
            
        Returns:
            ValidationResult with is_valid=True if date is within range
        """
        if date_value is None:
            return ValidationResult(is_valid=True)
            
        errors = []
        
        if min_date and date_value < min_date:
            errors.append({"field": field_name, "error": f"Date must be on or after {min_date.isoformat()}"})
            
        if max_date and date_value > max_date:
            errors.append({"field": field_name, "error": f"Date must be on or before {max_date.isoformat()}"})
            
        return ValidationResult(is_valid=len(errors) == 0, errors=errors)
    
    def run_custom_validator(self, validator_func: Callable[[Any], Tuple[bool, Optional[str]]], value: Any, field_name: str) -> ValidationResult:
        """
        Run a custom validation function
        
        Args:
            validator_func: Function that takes a value and returns (is_valid, error_message)
            value: The value to validate
            field_name: The field name being validated
            
        Returns:
            ValidationResult based on the custom validator's result
        """
        try:
            is_valid, error_msg = validator_func(value)
            errors = [] if is_valid else [{"field": field_name, "error": error_msg}]
            
            return ValidationResult(is_valid=is_valid, errors=errors)
        except Exception as e:
            logger.error(f"Error in custom validator for {field_name}: {str(e)}")
            return ValidationResult(is_valid=False, errors=[{"field": field_name, "error": f"Validation error: {str(e)}"}])
    
    def validate_all(self, validations: List[ValidationResult]) -> ValidationResult:
        """
        Combine multiple validation results
        
        Args:
            validations: List of ValidationResult objects
            
        Returns:
            Combined ValidationResult
        """
        all_errors = []
        is_valid = True
        
        for validation in validations:
            if not validation.is_valid:
                is_valid = False
                all_errors.extend(validation.errors)
                
        return ValidationResult(is_valid=is_valid, errors=all_errors)