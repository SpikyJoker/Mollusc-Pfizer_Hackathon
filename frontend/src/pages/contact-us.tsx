import React, { useState, useContext } from 'react';
import {Typography} from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Container } from '@/components/ui/container';
import { LucidePhone } from 'lucide-react';
import { Mail } from 'lucide-react';
import { CreateTicketModal } from '@/components/ui/ticket-modal';
import { TicketCategory, TicketPriority } from '@/types/customer-ticket';
import axios from 'axios';
import {  useAuth } from '@/context/AuthContext';

interface FormData {
  name: string;
  email: string;
  message: string;
}

const ContactUs: React.FC = () => {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    message: ''
  });
  const [status, setStatus] = useState<string>('');
  
  // Auth context to get user information
  const { user, isAuthenticated } = useAuth();
  
  // Ticket management state
  const [showCreateTicketModal, setShowCreateTicketModal] = useState(false);
  const [newTicket, setNewTicket] = useState({
    category: TicketCategory.Technical,
    subject: '',
    description: '',
    priority: TicketPriority.Medium
  });
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [ticketSubmitError, setTicketSubmitError] = useState('');
  const [ticketSubmitSuccess, setTicketSubmitSuccess] = useState('');

  // Ticket modal handlers
  const handleOpenCreateTicketModal = () => {
    setShowCreateTicketModal(true);
    setTicketSubmitError('');
    setTicketSubmitSuccess('');
  };
  
  const handleCloseCreateTicketModal = () => {
    setShowCreateTicketModal(false);
    // Reset the form
    setNewTicket({
      category: TicketCategory.Technical,
      subject: '',
      description: '',
      priority: TicketPriority.Medium
    });
  };
  
  const handleNewTicketChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setNewTicket(prev => ({
      ...prev,
      [name]: value
    }));
  };
  
  const handleSubmitNewTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newTicket.subject.trim()) {
      setTicketSubmitError('Please enter a subject for your ticket.');
      return;
    }
    
    if (!newTicket.description.trim()) {
      setTicketSubmitError('Please enter a description for your ticket.');
      return;
    }
    
    setIsSubmittingTicket(true);
    setTicketSubmitError('');
    
    try {
      // Check if user is logged in
      if (!user?.user_id) {
        setTicketSubmitError('You must be logged in to create a ticket. Please login or register first.');
        setIsSubmittingTicket(false);
        return;
      }
      
      const response = await axios.post('http://localhost:8000/tickets/', {
        user_id: user.user_id,
        category: newTicket.category,
        subject: newTicket.subject,
        description: newTicket.description,
        priority: newTicket.priority
      });
      
      // Show success message
      setTicketSubmitSuccess(`Ticket #${response.data.ticket_id} successfully created!`);
      
      // Reset the form but keep modal open to show success message
      setNewTicket({
        category: TicketCategory.Technical,
        subject: '',
        description: '',
        priority: TicketPriority.Medium
      });
      
      // Close modal after 3 seconds
      setTimeout(() => {
        handleCloseCreateTicketModal();
      }, 3000);
      
    } catch (error) {
      console.error('Error creating ticket:', error);
      setTicketSubmitError('An error occurred while creating your ticket. Please try again.');
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('Sending...');

    // const response = await fetch('http://localhost:5000/send-email', {
    //   method: 'POST',
    //   headers: {
    //     'Content-Type': 'application/json',
    //   },
    //   body: JSON.stringify(formData),
    // });

    // const result = await response.json();
    const result = {
      success: true,
    };
    // Mocking the response for demonstration purposes

    if (result.success) {
      setStatus('Message sent successfully!');
      setFormData({ name: '', email: '', message: '' });
    } else {
      setStatus('Failed to send message');
    }
  };

  return (
    <Container className='h-full min-h-screen flex-col justify-start items-center gap-2 sm:gap-8 p-2 sm:p-8'>
        <Typography variant={'h1'}>Contact Us</Typography>
        <Typography variant={'p'}>If you have any questions or would like to get in touch, don't hesitate to get in touch.</Typography>
        <div className='grid grid-cols-1 grid-flow-row h-fit p-2 sm:p-4 gap-2 text-accent'>
            <div className='flex flex-row border-2 border-secondary h-fit p-2 sm:p-4 gap-1 items-center'>
                <LucidePhone size={24} />
                <Typography variant={'h5'}>phone_number Number: 0118 999 881 999 119 7253</Typography>
            </div>
            <div className='flex flex-row border-2 border-primary-2 h-fit p-2 sm:p-4 gap-1 items-center'>
                <Mail size={24} />
                <Typography variant={'h5'}>Email Address: Helpline@RolsaTechnologies.co.uk</Typography>
            </div>
        </div>
        <Card className="flex flex-col w-full h-fit lg:h-[600px] justify-center p-8 max-w-[800px] mx-auto">
            <form onSubmit={handleSubmit}>
                <div>
                    <label>Name</label>
                    <Input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        required
                    />
                </div>
                <div>
                    <label>Email</label>
                    <Input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                    />
                </div>
                <div className='flex flex-col'>
                    <label>Message</label>
                    <textarea
                        name="message"
                        value={formData.message}
                        onChange={handleChange}
                        required
                        className='border rounded-md p-2 shadow-md'
                    />
                </div>
                <Button type="submit" variant={'default'} className="mt-4">
                    Send
                </Button>
            </form>
            <p>{status}</p>
        </Card>
        <Typography variant={'h2'}>Have a problem?</Typography>
        <div className='flex flex-col gap-2 justify-start items-center h-fit'>
            <Typography variant={'p'} className='text-center'>Our admin staff are here to help with any website or service related issues. We aim to respond to all queries within 24 hours. </Typography>
            <Button onClick={handleOpenCreateTicketModal}>Create a ticket</Button>
        </div>
        <CreateTicketModal
          isOpen={showCreateTicketModal}
          onClose={handleCloseCreateTicketModal}
          onSubmit={handleSubmitNewTicket}
          ticketData={newTicket}
          onChange={handleNewTicketChange}
          isSubmitting={isSubmittingTicket}
          submitError={ticketSubmitError}
          submitSuccess={ticketSubmitSuccess}
        />
    </Container>
  );
};

export default ContactUs;
