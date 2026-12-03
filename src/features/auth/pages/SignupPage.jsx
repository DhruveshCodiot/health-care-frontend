import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '@/components/common/Button';
import { MESSAGES } from '@/constants/messages';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyApiErrorsToForm } from '@/utils/error';
import AuthHeader from '../components/AuthHeader';
import AuthResult from '../components/AuthResult';
import SignupForm from '../components/SignupForm';

const REDIRECT_DELAY_MS = 4000;

/** Fields sent to the API - confirmPassword and the terms flag never leave the client. */
const toSignupPayload = ({ firstName, lastName, email, phone, organization, password }) => ({
  firstName: firstName.trim(),
  lastName: lastName.trim(),
  email: email.trim().toLowerCase(),
  phone: phone.trim(),
  organization: organization.trim(),
  password,
});

const SignupPage = () => {
  useDocumentTitle('Create account');
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!completed) return undefined;
    const timer = setTimeout(() => navigate(ROUTES.LOGIN, { replace: true }), REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [completed, navigate]);

  const handleSubmit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await signup(toSignupPayload(values));
        setCompleted(true);
      } catch (error) {
        applyApiErrorsToForm(error, helpers);
      }
    },
    [signup],
  );

  if (completed) {
    return (
      <AuthResult
        title="Account created"
        message={`${MESSAGES.SIGNUP_SUCCESS} Redirecting you to sign in…`}
      >
        <Button to={ROUTES.LOGIN} iconRight={ArrowRight} size="lg" fullWidth>
          Go to Sign In
        </Button>
      </AuthResult>
    );
  }

  return (
    <>
      <AuthHeader
        title="Create your account"
        subtitle="Get your team started with MediCare in minutes."
      />
      <SignupForm onSubmit={handleSubmit} />
    </>
  );
};

export default SignupPage;
