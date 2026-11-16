import React from 'react';
import { Card, CardAction, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/card';
import { Typography } from './ui/typography';
// Mock database response
const testimonialsData = [
    {
        id: 1,
        quote: "This product changed my life!",
        image: UserImage1,
        title: "Satisfied Customer",
        name: "John Doe"
    },
    {
        id: 2,
        quote: "Excellent service and quality.",
        image: UserImage2,
        title: "Happy Client",
        name: "Jane Smith"
    },
    {
        id: 3,
        quote: "Highly recommend to everyone.",
        image: UserImage3,
        title: "Loyal Customer",
        name: "Alice Johnson"
    }
];

import UserImage1 from '@/assets/UserImage1.png';
import UserImage2 from '@/assets/UserImage2.png';
import UserImage3 from '@/assets/UserImage3.png';

const Testimonials = () => {
    return (
        <section id="testimonials" className='w-full h-fit flex flex-col gap-8 p-8'>
            <Typography variant={'h2'} className="mt-4! w-fit">Testimonials</Typography>
            <div className='flex md:flex-row flex-col justify-around items-center gap-2'>
            {testimonialsData.map((testimonial) => (
                <Card key={testimonial.id} className='w-full md:w-1/3 max-w-[320px] min-w-fit '>
                    <CardHeader>{testimonial.quote}</CardHeader>
                    <CardFooter className='flex flex-row items-center gap-2'>
                        <img src={testimonial.image} alt={`${testimonial.name}'s image`} className='w-8 aspect-square rounded-full' />
                        <CardDescription className='flex flex-col'>
                            {testimonial.title}
                            <small>{testimonial.name}</small>
                        </CardDescription>
                    </CardFooter>
                </Card>
            ))}
            </div>
        </section>
    );
};


export default Testimonials;