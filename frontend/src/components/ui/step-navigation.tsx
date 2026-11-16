import React, { Children, createContext, useContext, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import {Alert} from '@/components/ui/alert'; // Ensure Alert is correctly imported
import { Button } from '@/components/ui/button';
import LoadingSpinner from '@/components/ui/loading-indicator';
import { cn } from '@/lib/utils';

// Props for the step navigation container
interface StepNavigationContainerProps extends React.HTMLAttributes<HTMLDivElement> {
    steps: string[];
    onSubmit?: (e?: React.FormEvent) => Promise<void>;
    formType?: 'consultation' | 'installation' | 'generic';
    initialStep?: number;
}

// Create a context to share step navigation state with children
interface StepNavigationContextType {
    currentStep: number;
    totalSteps: number;
    goToNextStep: () => void;
    goToPrevStep: () => void;
    submitForm: (e?: React.FormEvent) => void;
    isLoading: boolean;
    errorMessage: string;
    setErrorMessage: (message: string) => void;
    agreeTOC: boolean;
    setAgreeTOC: (agree: boolean) => void;
    registerStepValidator: (step: number, validator: () => boolean) => void;
    formType: 'consultation' | 'installation' | 'generic';
}

const StepNavigationContext = createContext<StepNavigationContextType | undefined>(undefined);

// Hook to use the step navigation context
export const useStepNavigation = () => {
    const context = useContext(StepNavigationContext);
    if (!context) {
        throw new Error('useStepNavigation must be used within a StepNavigationProvider');
    }
    return context;
};

// Use a ref for storing validators to prevent rerenders
const StepNavigationContainer = React.forwardRef<HTMLDivElement, StepNavigationContainerProps>(
    ({ 
        className, 
        steps, 
        onSubmit,
        formType = 'generic',
        initialStep = 1,
        ...props 
    }, ref) => {
    const [currentStep, setCurrentStep] = useState<number>(initialStep - 1);
    const [loading, setLoading] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [agreeTOC, setAgreeTOC] = useState<boolean>(false);
    
    // Use a ref to store validators instead of state to avoid rerenders
    const stepValidatorsRef = React.useRef<{[key: number]: () => boolean}>({});
    
    // Register validator without causing rerender
    const registerStepValidator = React.useCallback((step: number, validator: () => boolean) => {
        stepValidatorsRef.current[step] = validator;
    }, []);

    // Validate the current step
    const validateCurrentStep = React.useCallback(() => {
        const validator = stepValidatorsRef.current[currentStep];
        if (!validator) return true;
        return validator();
    }, [currentStep]);

    // Go to previous step
    const goToPrevStep = React.useCallback((): void => {
        if (currentStep > 0) {
            setCurrentStep(prev => prev - 1);
            setErrorMessage('');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, [currentStep]);

    // Go to next step with validation
    const goToNextStep = React.useCallback((): void => {
        if (!validateCurrentStep()) return;
        
        setErrorMessage('');
        setCurrentStep(prev => prev + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [validateCurrentStep]);

    // Submit form or go to next step
    const submitForm = React.useCallback(async (e?: React.FormEvent): Promise<void> => {
        if (e) e.preventDefault();
        
        console.log('submitForm called', { 
            currentStep, 
            totalSteps: steps.length, 
            validators: Object.keys(stepValidatorsRef.current) 
        });
        
        // If not on the last step, go to next step
        if (currentStep < steps.length - 1) {
            console.log('Not on last step, attempting to go to next step');
            
            // Check if there's a validator for the current step
            if (stepValidatorsRef.current[currentStep]) {
                const isValid = stepValidatorsRef.current[currentStep]();
                console.log(`Validation for step ${currentStep}: ${isValid ? 'PASSED' : 'FAILED'}`);
                if (!isValid) return;
            } else {
                console.log(`No validator found for step ${currentStep}`);
            }
            
            goToNextStep();
            return;
        }
        
        // Final validation and TOC check
        if (!validateCurrentStep()) {
            console.log('Final validation failed');
            return;
        }
        
        if (formType !== 'generic' && !agreeTOC) {
            setErrorMessage('Please agree to the terms and conditions.');
            console.log('Terms and conditions not accepted');
            return;
        }
        
        setLoading(true);
        
        try {
            console.log('Submitting form...');
            if (onSubmit && e) {
                await onSubmit(e);
            }
        } catch (error) {
            console.error('Error submitting form:', error);
            setErrorMessage('An error occurred while submitting the form. Please try again.');
        } finally {
            setLoading(false);
        }
    }, [currentStep, steps.length, goToNextStep, validateCurrentStep, formType, agreeTOC, onSubmit]);

    // Memoize context value to prevent unnecessary rerenders of consumers
    const contextValue = React.useMemo(() => ({
        currentStep: currentStep + 1, // Convert to 1-based for consumers
        totalSteps: steps.length,
        goToNextStep,
        goToPrevStep,
        submitForm,
        isLoading: loading,
        setErrorMessage,
        errorMessage,
        agreeTOC,
        setAgreeTOC,
        registerStepValidator,
        formType
    }), [
        currentStep, 
        steps.length, 
        goToNextStep,
        goToPrevStep,
        submitForm,
        loading,
        errorMessage,
        agreeTOC,
        setAgreeTOC,
        registerStepValidator,
        formType
    ]);

    if (loading && currentStep === 0) {
        return (
            <LoadingSpinner className="w-16 h-16" />
        );
    }

    return (
        <StepNavigationContext.Provider value={contextValue}>
            <Card
                ref={ref as React.Ref<HTMLDivElement>}
                className={`w-full max-w-4xl ${className}`}
                {...props}
            >
                <CardHeader>
                    <CardTitle className="text-2xl">
                        {steps[currentStep]}
                    </CardTitle>
                </CardHeader>

                <CardContent>
                    {errorMessage && (
                        <Alert 
                            variant="error" 
                            title="Error" 
                            description={errorMessage} 
                            className="mb-6"
                        />
                    )}
                    {props.children}
                </CardContent>
                <CardFooter className="flex justify-between">
                    {currentStep > 0 && (
                        <Button 
                        variant="outline" 
                        onClick={goToPrevStep}
                        disabled={loading}
                        >
                        Back
                        </Button>
                    )}
                    
                    <div className="ml-auto">
                        <Button 
                            variant="default" 
                            onClick={submitForm}
                            disabled={loading || (currentStep === steps.length - 1 && formType !== 'generic' && !agreeTOC)}
                        >
                            {loading ? (
                            <>
                                <LoadingSpinner className="w-4 h-4 mr-2" />
                                Processing...
                            </>
                            ) : (
                            currentStep < steps.length - 1 ? 'Continue' : 
                                formType === 'consultation' ? 'Confirm Consultation Booking' :
                                formType === 'installation' ? 'Confirm Installation Booking' :
                                'Submit'
                            )}
                        </Button>
                    </div>
                </CardFooter>
            </Card>
        </StepNavigationContext.Provider>
    );    
});

// Create Step component to wrap each step's content
export interface StepProps extends React.HTMLAttributes<HTMLDivElement> {
    stepIndex: number;
    validator?: () => boolean;
}

export const Step = React.memo(({ 
    stepIndex, 
    validator = () => true,
    children 
}: StepProps) => {
    const { currentStep, registerStepValidator } = useStepNavigation();
    
    // Use a stable reference for the validator function to avoid re-registering
    const validatorRef = React.useRef(validator);
    
    // Update the ref if the validator changes
    React.useEffect(() => {
        validatorRef.current = validator;
    }, [validator]);
    
    // Create a stable wrapper function that uses the ref
    const stableValidator = React.useCallback(() => {
        console.log(`Running validator for step ${stepIndex-1}`);
        return validatorRef.current();
    }, [stepIndex]);
    
    // Register the validator only once when the component mounts
    React.useEffect(() => {
        console.log(`Registering validator for step ${stepIndex-1}`);
        registerStepValidator(stepIndex - 1, stableValidator);
        
        // We're intentionally not including stableValidator in the deps
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stepIndex, registerStepValidator]);
    
    // Only render children when this step is active
    if (currentStep !== stepIndex) {
        return null;
    }
    
    return <div>{children}</div>;
});

export default StepNavigationContainer;
