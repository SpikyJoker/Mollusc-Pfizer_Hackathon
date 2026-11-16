#!/usr/bin/env python3
"""
This script generates TypeScript interfaces from Pydantic models.
It parses the Python files to extract Pydantic models and converts them to TypeScript interfaces.
"""

import os
import re
import inspect
import importlib.util
import sys
from typing import Dict, List, Set, Any, Optional, Union, Tuple, get_type_hints, get_origin, get_args

# Add the backend directory to the Python path to allow proper imports
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.append(backend_dir)

# Type mapping from Python to TypeScript
TYPE_MAPPING = {
    "str": "string",
    "int": "number",
    "float": "number",
    "bool": "boolean",
    "List": "Array",
    "Dict": "Record",
    "Optional": "any",  # Will be handled separately
    "Any": "any",
    "datetime": "string",  # ISO date string in TypeScript
    "date": "string",
    "time": "string",
    "UUID": "string",
}

def mock_import_unavailable_modules():
    """Create mock modules for dependencies that might be unavailable."""
    # List of modules to mock
    modules_to_mock = ['database']
    
    for module_name in modules_to_mock:
        if module_name not in sys.modules:
            # Create a new empty module
            mock_module = type(sys)(module_name)
            
            # For database module, add placeholder classes
            if module_name == 'database':
                # Create mock classes that might be imported
                classes_to_mock = [
                    'User', 'Property', 'Consultation', 'Installation', 
                    'EnergyCalculation', 'CarbonFootprintCalculation', 
                    'NewsletterSubscription', 'CustomerTicket', 'AccessRight'
                ]
                
                for class_name in classes_to_mock:
                    # Create empty class
                    setattr(mock_module, class_name, type(class_name, (), {}))
                
                # For enum-like classes like AccessRight
                access_right = type('AccessRight', (), {
                    'CUSTOMER': 'CUSTOMER',
                    'SUPPORT': 'SUPPORT',
                    'SERVICER': 'SERVICER',
                    'SALES': 'SALES',
                    'WRITER': 'WRITER',
                    'LEGAL': 'LEGAL',
                    'MANAGER': 'MANAGER',
                    'ADMIN': 'ADMIN'
                })
                setattr(mock_module, 'AccessRight', access_right)
            
            # Add the mocked module to sys.modules
            sys.modules[module_name] = mock_module

def get_pydantic_models_from_file(file_path: str) -> List[Tuple[str, Any]]:
    """Extract Pydantic model classes from a Python file."""
    # Set up mocks for missing modules
    mock_import_unavailable_modules()
    
    # Import the file as a module
    module_name = os.path.splitext(os.path.basename(file_path))[0]
    spec = importlib.util.spec_from_file_location(module_name, file_path)
    module = importlib.util.module_from_spec(spec)
    
    try:
        spec.loader.exec_module(module)
    except Exception as e:
        print(f"Warning: Error loading module {module_name}: {e}")
        print("Continuing with partial extraction...")
    
    # Find all Pydantic model classes
    models = []
    for name, obj in inspect.getmembers(module):
        # Check if it's a class and a subclass of BaseModel
        try:
            if (inspect.isclass(obj) and 
                hasattr(obj, "__base__") and 
                obj.__base__.__name__ == "BaseModel"):
                models.append((name, obj))
        except Exception:
            # Skip if there's an error checking the class
            continue
    
    return models

def convert_type_to_typescript(python_type: Any) -> str:
    """Convert a Python type to TypeScript type."""
    # Handle basic types
    if hasattr(python_type, "__name__") and python_type.__name__ in TYPE_MAPPING:
        return TYPE_MAPPING[python_type.__name__]
    
    # Handle string types (for type annotations given as strings)
    if isinstance(python_type, str):
        type_name = python_type.split(".")[-1]  # Handle imported types
        if type_name in TYPE_MAPPING:
            return TYPE_MAPPING[type_name]
        return type_name  # Custom type, keep the name
    
    # Handle Optional types
    try:
        if get_origin(python_type) is Union:
            args = get_args(python_type)
            if len(args) == 2 and args[1] is type(None):
                inner_type = convert_type_to_typescript(args[0])
                return f"{inner_type} | null"
    except Exception:
        # If there's an error, default to "any"
        return "any"
    
    # Handle List, Dict, etc.
    try:
        origin = get_origin(python_type)
        if origin:
            args = get_args(python_type)
            if origin is list:
                inner_type = convert_type_to_typescript(args[0])
                return f"Array<{inner_type}>"
            elif origin is dict:
                key_type = convert_type_to_typescript(args[0])
                value_type = convert_type_to_typescript(args[1])
                return f"Record<{key_type}, {value_type}>"
    except Exception:
        # If there's an error, default to "any"
        return "any"
    
    # Handle unsupported types
    return "any"

def generate_typescript_interface(model_name: str, model_class: Any) -> str:
    """Generate TypeScript interface from a Pydantic model class."""
    try:
        fields = model_class.__annotations__ if hasattr(model_class, "__annotations__") else {}
        
        interface_lines = [f"export interface {model_name} {{"]
        
        # Get default values for fields
        defaults = {}
        try:
            defaults = {field: getattr(model_class, field, None) for field in fields}
        except Exception:
            # If there's an error getting defaults, proceed without them
            pass
        
        for field_name, field_type in fields.items():
            optional = ""
            # Check if field is optional (has a default value or is Optional)
            try:
                if field_name in defaults or (
                    get_origin(field_type) is Union and type(None) in get_args(field_type)
                ):
                    optional = "?"
            except Exception:
                # If there's an error checking optionality, assume it's required
                pass
                
            try:
                ts_type = convert_type_to_typescript(field_type)
                interface_lines.append(f"  {field_name}{optional}: {ts_type};")
            except Exception:
                # If there's an error converting this field, use any
                interface_lines.append(f"  {field_name}{optional}: any;")
        
        interface_lines.append("}")
        return "\n".join(interface_lines)
    except Exception as e:
        print(f"Error generating interface for {model_name}: {e}")
        return f"export interface {model_name} {{ /* Error generating interface */ }}"

def generate_typescript_file(models: List[Tuple[str, Any]], output_file: str) -> None:
    """Generate a TypeScript file with interfaces from Pydantic models."""
    import datetime
    
    ts_content = [
        "// AUTOGENERATED FILE - DO NOT EDIT",
        "// This file was automatically generated from Pydantic models",
        "// Generated on: " + datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "",
        "/* eslint-disable */",
        "",
        "// Type definitions for database models",
        "export type AccessRight = 'CUSTOMER' | 'SUPPORT' | 'SERVICER' | 'SALES' | 'WRITER' | 'LEGAL' | 'MANAGER' | 'ADMIN';",
        "",
    ]
    
    # Add interfaces
    for model_name, model_class in models:
        ts_interface = generate_typescript_interface(model_name, model_class)
        ts_content.append(ts_interface)
        ts_content.append("")  # Add a blank line between interfaces
    
    # Create output directory if it doesn't exist
    os.makedirs(os.path.dirname(os.path.abspath(output_file)), exist_ok=True)
    
    # Write to file
    with open(output_file, "w") as f:
        f.write("\n".join(ts_content))
    
    print(f"Generated TypeScript interfaces for {len(models)} models in {output_file}")

def main():
    """Main entry point."""
    if len(sys.argv) < 3:
        print("Usage: python pydantic_to_typescript.py <input_file> <output_file>")
        sys.exit(1)
    
    input_file = sys.argv[1]
    output_file = sys.argv[2]
    
    # Get models
    models = get_pydantic_models_from_file(input_file)
    
    # Generate TypeScript
    generate_typescript_file(models, output_file)

if __name__ == "__main__":
    import datetime
    main()